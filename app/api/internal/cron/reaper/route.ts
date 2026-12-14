import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { containers, walletTransactions } from "@/drizzle/schema";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { razorpay } from "@/lib/razorpay";
import { verifyCronSecret } from "@/lib/cron-auth";
import { closeOutContainerInDb } from "@/lib/container-lifecycle";
import { ok, fail } from "@/types/api";

export async function GET(req: Request) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  logger.info("[cron/reaper] Starting once-daily stale-row audit...");

  let containersCleaned = 0;
  let emergencyStopped = 0;

  try {
    // 1. Emergency closeout for containers stuck in 'stopping' past 180s (F12)
    const threeMinutesAgo = new Date(Date.now() - 180_000);
    const stuckStopping = await db
      .select({
        id: containers.id,
        stopRequestedAt: containers.stopRequestedAt,
      })
      .from(containers)
      .where(
        and(
          eq(containers.status, "stopping"),
          lt(containers.stopRequestedAt, threeMinutesAgo),
        ),
      );

    for (const row of stuckStopping) {
      const res = await closeOutContainerInDb(row.id, "USER_STOPPED", 1, {
        billUpTo: row.stopRequestedAt ?? undefined,
      });
      if (res.success && !res.alreadyClosed) {
        emergencyStopped++;
      }
    }

    // 2. Clean up containers stuck in booting/running > 8 hours when host crashed
    const eightHoursAgo = new Date(Date.now() - 8 * 60 * 60 * 1000);
    const staleRows = await db
      .select({ id: containers.id })
      .from(containers)
      .where(
        and(
          inArray(containers.status, ["booting", "running"]),
          lt(containers.startedAt, eightHoursAgo),
        ),
      );

    if (staleRows.length > 0) {
      const staleIds = staleRows.map((r) => r.id);
      await db
        .update(containers)
        .set({ status: "failed", stoppedAt: new Date() })
        .where(inArray(containers.id, staleIds));

      containersCleaned = staleIds.length;
      logger.warn(
        { cleaned: staleIds.length, ids: staleIds },
        "[cron/reaper] Marked stale rows as failed",
      );
    }
  } catch (error) {
    logger.error(
      formatApiError(req, error),
      "[cron/reaper] container audit failed",
    );
  }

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
      return NextResponse.json(
        ok(
          {
            containersCleaned,
            emergencyStopped,
            walletReconciled: 0,
            walletFailed: 0,
          },
          "Reaper complete",
          200,
        ),
        { status: 200 },
      );
    }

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
          const paymentsRes = await razorpay.orders.fetchPayments(
            txn.razorpayOrderId,
          );
          const payments = (
            paymentsRes as unknown as {
              items: Array<{ id: string; status: string; amount: number }>;
            }
          ).items;
          const captured = payments?.find((p) => p.status === "captured");

          if (!captured) continue;

          const result = await db.execute<{
            claimed_count: string;
            credited_count: string;
          }>(sql`
            WITH claimed AS (
              UPDATE wallet_transactions
              SET type = 'topup',
                  amount_paise = ${order.amount},
                  razorpay_payment_id = ${captured.id}
              WHERE id = ${txn.id}
                AND razorpay_payment_id IS NULL
              RETURNING email
            ),
            credited AS (
              UPDATE users u
              SET
                credits_balance_paise = COALESCE(u.credits_balance_paise, 0) + GREATEST(0, ${order.amount} - u.debt_paise),
                debt_paise = GREATEST(0, u.debt_paise - ${order.amount})
              FROM claimed c
              WHERE u.email = c.email
              RETURNING u.email
            )
            SELECT
              (SELECT count(*) FROM claimed) AS claimed_count,
              (SELECT count(*) FROM credited) AS credited_count;
          `);

          const { claimed_count, credited_count } = result.rows[0];
          if (claimed_count !== "0" && credited_count !== "0") {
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
        logger.error(
          { orderId: txn.razorpayOrderId, err: txnErr },
          "[cron/reaper] failed to verify order with Razorpay",
        );
      }
    }

    return NextResponse.json(
      ok(
        {
          containersCleaned,
          emergencyStopped,
          walletReconciled: recovered,
          walletFailed: failed,
        },
        "Reaper complete",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(
      formatApiError(req, err),
      "[cron/reaper] wallet reconciliation failed",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
