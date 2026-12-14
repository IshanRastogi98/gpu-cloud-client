import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { sql, and, eq, ne } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { walletTransactions } from "@/drizzle/schema";
import { KnownWebhookEvent } from "@/types/razorpay";
import { RedisUnavailableError, safeRateLimit } from "@/lib/redis";
import { resolveRateLimitIp } from "@/lib/request-ip";

export function verifyRazorpaySignature(
  rawBody: string,
  signature: string | null,
): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected);
  const signatureBuf = Buffer.from(signature);

  if (expectedBuf.length !== signatureBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, signatureBuf);
}

export async function POST(req: Request) {
  try {
    // 1. Verify HMAC FIRST — never rate-limit valid Razorpay deliveries before signature check (F9)
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");

    if (!verifyRazorpaySignature(rawBody, signature)) {
      const clientIp = resolveRateLimitIp(req, "payments.webhook");
      const allowed = await safeRateLimit(
        `rate:webhook-probe:${clientIp}`,
        10,
        60,
        { failClosed: true },
      );
      logger.warn(
        { path: req.url, clientIp },
        "[payments/webhook] HMAC signature mismatch",
      );
      if (!allowed) {
        return NextResponse.json(fail("Too many invalid requests", 429), {
          status: 429,
        });
      }
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    const rawJson = JSON.parse(rawBody) as unknown;
    const parsed = KnownWebhookEvent.safeParse(rawJson);
    if (!parsed.success) {
      logger.info(
        { event: (rawJson as Record<string, unknown>)?.event },
        "[payments/webhook] unhandled event type, acknowledging",
      );
      return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
    }

    const webhookEvent = parsed.data;

    if (webhookEvent.event === "payment.captured") {
      const {
        order_id,
        id: paymentId,
        amount,
        currency,
      } = webhookEvent.payload.payment.entity;

      if (currency !== "INR" || amount <= 0) {
        logger.warn(
          { order_id, currency, amount },
          "[payments/webhook] Invalid currency or amount",
        );
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      const [pendingTxn] = await db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.razorpayOrderId, order_id))
        .limit(1);

      if (!pendingTxn) {
        logger.warn({ order_id }, "[payments/webhook] unrecognised order_id");
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      if (pendingTxn.amountPaise !== amount) {
        logger.error(
          {
            expected: pendingTxn.amountPaise,
            received: amount,
            orderId: order_id,
          },
          "[payments/webhook] amount mismatch — refusing credit",
        );
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      // Single atomic CTE: claim txn, settle debt_paise first, credit remainder, mark paid invoices (F9, F17)
      const result = await db.execute<{
        claimed_count: string;
        credited_count: string;
        debt_after: number | null;
      }>(sql`
        WITH claimed AS (
          UPDATE wallet_transactions
          SET type = 'topup',
              amount_paise = ${amount},
              razorpay_payment_id = ${paymentId}
          WHERE id = ${pendingTxn.id}
            AND razorpay_payment_id IS NULL
          RETURNING email
        ),
        credited AS (
          UPDATE users u
          SET
            credits_balance_paise = COALESCE(u.credits_balance_paise, 0) + GREATEST(0, ${amount} - u.debt_paise),
            debt_paise = GREATEST(0, u.debt_paise - ${amount})
          FROM claimed c
          WHERE u.email = c.email
          RETURNING u.email, u.debt_paise
        ),
        settled_invoices AS (
          UPDATE invoices i
          SET status = 'paid', paid_at = NOW()
          FROM credited cr
          WHERE i.email = cr.email
            AND cr.debt_paise = 0
            AND i.status = 'unpaid'
        )
        SELECT
          (SELECT count(*) FROM claimed) AS claimed_count,
          (SELECT count(*) FROM credited) AS credited_count,
          (SELECT debt_paise FROM credited LIMIT 1) AS debt_after;
      `);

      const { claimed_count, credited_count } = result.rows[0];

      if (claimed_count === "0") {
        logger.info(
          { paymentId },
          "[payments/webhook] duplicate delivery, already processed",
        );
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      if (credited_count === "0") {
        logger.error(
          { email: pendingTxn.email, amount, paymentId, orderId: order_id },
          "[payments/webhook] CRITICAL: payment captured but no matching user",
        );
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      logger.info(
        { email: pendingTxn.email, amount, paymentId },
        "[payments/webhook] wallet credited and debt settled",
      );
    }

    if (webhookEvent.event === "payment.failed") {
      const { order_id } = webhookEvent.payload.payment.entity;

      await db
        .update(walletTransactions)
        .set({ type: "failed" })
        .where(
          and(
            eq(walletTransactions.razorpayOrderId, order_id),
            ne(walletTransactions.type, "topup"),
          ),
        );

      logger.info({ order_id }, "[payments/webhook] payment marked failed");
    }

    return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      logger.error(
        formatApiError(req, err),
        "[payments/webhook] malformed JSON body",
      );
      return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
    }
    if (err instanceof z.ZodError) {
      logger.error(
        formatApiError(req, err),
        "[payments/webhook] unrecognised payload shape",
      );
      return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
    }
    if (err instanceof RedisUnavailableError) {
      return NextResponse.json(
        fail("Service temporarily unavailable. Please try again shortly.", 503),
        { status: 503, headers: { "Retry-After": "60" } },
      );
    }
    logger.error(formatApiError(req, err), "[payments/webhook POST]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
