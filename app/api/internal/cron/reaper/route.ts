import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { containers, users, walletTransactions } from "@/drizzle/schema";
import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { razorpay } from "@/lib/razorpay";

// Once-daily coarse consistency audit.
// Real-time session enforcement (2-hr warning, balance kill, 4-hr cap) is handled
// by the Host reconciler loop (90s cadence) — NOT here.
// This cron's only remaining job: clean up stale rows where the Host is offline
// or crashed and never sent a shutdown callback.
export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  logger.info("[cron/reaper] Starting once-daily stale-row audit...");

  let containersCleaned = 0;

  try {
    // Find containers stuck in booting/running state for > 8 hours where the host
    // is either offline or hasn't sent a heartbeat in the last 10 minutes.
    // These are sessions the Host never got to clean up (e.g. host crashed before SIGTERM completed).
    const eightHoursAgo = new Date(Date.now() - 8 * 60 * 60 * 1000);

    const staleRows = await db
      .select({
        id: containers.id,
        email: containers.email,
        containerId: containers.containerId,
        startedAt: containers.startedAt,
      })
      .from(containers)
      .where(
        and(
          inArray(containers.status, ["booting", "running"]),
          lt(containers.startedAt, eightHoursAgo),
        ),
      );

    if (staleRows.length === 0) {
      logger.info("[cron/reaper] No stale rows found - audit complete");
    } else {
      logger.warn(
        { count: staleRows.length },
        "[cron/reaper] Found stale rows — host likely crashed without cleanup",
      );

      // Mark failed in DB only — no Docker or GPU teardown since the host is gone.
      // Billing is skipped here intentionally; a proper closeOut cannot run without the Host.
      // These rows are an edge case (host crash) and represent already-lost sessions.
      const staleIds = staleRows.map((r) => r.id);
      await db
        .update(containers)
        .set({
          status: "failed",
          stoppedAt: new Date(),
        })
        .where(inArray(containers.id, staleIds));

      logger.info(
        { cleaned: staleIds.length, ids: staleIds },
        "[cron/reaper] Marked stale rows as failed",
      );

      containersCleaned = staleIds.length;
    }
  } catch (error) {
    logger.error(
      formatApiError(req, error),
      "[cron/reaper] container audit failed",
    );
  }

  // Stale pending wallet transaction reconciliation.
  // For each pending txn older than 24h, check Razorpay for the real order state.
  // A missed webhook (captured but never delivered) gets credited here; abandoned orders get closed.
  // Independent try/catch — a Razorpay API blip doesn't fail the whole cron run.
  try {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const stalePending = await db
      .select()
      .from(walletTransactions)
      .where(
        and(
          eq(walletTransactions.type, "pending"),
          lt(walletTransactions.createdAt, twentyFourHoursAgo),
        ),
      );

    if (stalePending.length === 0) {
      logger.info("[cron/reaper] No stale pending wallet txns");
      return NextResponse.json(
        { containersCleaned, walletReconciled: 0, walletFailed: 0 },
        { status: 200 },
      );
    }

    logger.info(
      { count: stalePending.length },
      "[cron/reaper] Found stale pending wallet txns, verifying with Razorpay",
    );

    let recovered = 0;
    let failed = 0;

    for (const txn of stalePending) {
      if (!txn.razorpayOrderId) {
        await db
          .update(walletTransactions)
          .set({ type: "failed" })
          .where(eq(walletTransactions.id, txn.id));
        failed++;
        continue;
      }

      try {
        const order = await razorpay.orders.fetch(txn.razorpayOrderId);

        if (order.status === "paid") {
          // fetchPayments gives the real pay_... ID — order.id is an order_... ID
          const paymentsRes = await razorpay.orders.fetchPayments(
            txn.razorpayOrderId,
          );
          const payments = (
            paymentsRes as unknown as {
              items: Array<{ id: string; status: string; amount: number }>;
            }
          ).items;
          const captured = payments?.find((p) => p.status === "captured");

          if (!captured) {
            logger.warn(
              { orderId: txn.razorpayOrderId },
              "[cron/reaper] order paid but no captured payment entity — skipping",
            );
            continue;
          }

          // Same atomic CTE as the webhook handler — if the webhook won the race,
          // claimed returns 0 rows and we skip crediting without double-writing.
          const result = await db.execute(sql`
            WITH claimed AS (
              UPDATE wallet_transactions
              SET type                = 'topup',
                  amount_paise        = ${order.amount},
                  razorpay_payment_id = ${captured.id}
              WHERE id = ${txn.id}
                AND razorpay_payment_id IS NULL
              RETURNING email
            ),
            credited AS (
              UPDATE users
              SET credits_balance_paise = credits_balance_paise + ${order.amount}
              WHERE email = (SELECT email FROM claimed)
              RETURNING email
            )
            SELECT
              (SELECT count(*) FROM claimed)  AS claimed_count,
              (SELECT count(*) FROM credited) AS credited_count;
          `);

          const { claimed_count, credited_count } = result.rows[0] as {
            claimed_count: string;
            credited_count: string;
          };

          if (claimed_count === "0") {
            logger.info(
              { orderId: txn.razorpayOrderId },
              "[cron/reaper] already processed by webhook, skipping credit",
            );
            continue;
          }

          if (credited_count === "0") {
            logger.error(
              { email: txn.email, orderId: txn.razorpayOrderId },
              "[cron/reaper] CRITICAL: recovered payment but no user row - manual reconciliation required",
            );
          } else {
            logger.warn(
              { orderId: txn.razorpayOrderId, email: txn.email },
              "[cron/reaper] recovered missed webhook - wallet credited",
            );
            recovered++;
          }
        } else {
          await db
            .update(walletTransactions)
            .set({ type: "failed" })
            .where(eq(walletTransactions.id, txn.id));
          failed++;
        }
      } catch (txnErr) {
        // Single txn Razorpay call failed — log and continue with the rest
        logger.error(
          { orderId: txn.razorpayOrderId, err: txnErr },
          "[cron/reaper] failed to verify order with Razorpay, skipping",
        );
      }
    }

    logger.info(
      { recovered, failed },
      "[cron/reaper] wallet reconciliation complete",
    );

    return NextResponse.json(
      { containersCleaned, walletReconciled: recovered, walletFailed: failed },
      { status: 200 },
    );
  } catch (err) {
    logger.error(
      formatApiError(req, err),
      "[cron/reaper] wallet reconciliation failed",
    );
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
