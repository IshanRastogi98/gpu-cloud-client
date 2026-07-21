import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { sql, and, eq, isNull, ne } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { users, walletTransactions } from "@/drizzle/schema";
import { KnownWebhookEvent } from "@/types/razorpay";

// Rate limiting

const buckets = new Map<string, { tokens: number; lastRefill: number }>();
const MAX_TOKENS = 20;
const REFILL_MS = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(ip) ?? { tokens: MAX_TOKENS, lastRefill: now };
  if (now - bucket.lastRefill > REFILL_MS) {
    bucket.tokens = MAX_TOKENS;
    bucket.lastRefill = now;
  }
  if (bucket.tokens <= 0) {
    buckets.set(ip, bucket);
    return false;
  }
  bucket.tokens -= 1;
  buckets.set(ip, bucket);
  return true;
}

// Signature verification

// Handles null, wrong-length, and wrong-value signatures without throwing.
// crypto.timingSafeEqual throws RangeError on mismatched buffer lengths -
// the explicit length check below prevents that crash path.
function verifyRazorpaySignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected);
  const signatureBuf = Buffer.from(signature);

  if (expectedBuf.length !== signatureBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, signatureBuf);
}

// Handler

export async function POST(req: Request) {
  // Rate limit before any I/O
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!checkRateLimit(ip)) {
    return NextResponse.json(fail("Too many requests", 429), { status: 429 });
  }

  try {
    // text(), not json() - raw bytes are needed for the HMAC
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");

    if (!verifyRazorpaySignature(rawBody, signature)) {
      logger.warn({ path: req.url }, "[payments/webhook] HMAC signature mismatch - probe or misconfigured secret");
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    // Safe to parse after HMAC passes
    const rawJson = JSON.parse(rawBody) as unknown;

    const parsed = KnownWebhookEvent.safeParse(rawJson);
    if (!parsed.success) {
      // Unknown event type - not our concern; return 200 so Razorpay stops retrying
      logger.info(
        { event: (rawJson as Record<string, unknown>)?.event },
        "[payments/webhook] unhandled event type, acknowledging",
      );
      return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
    }

    const webhookEvent = parsed.data;

    // payment.captured
    if (webhookEvent.event === "payment.captured") {
      const { order_id, id: paymentId, amount } = webhookEvent.payload.payment.entity;

      const [pendingTxn] = await db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.razorpayOrderId, order_id))
        .limit(1);

      if (!pendingTxn) {
        // Unrecognised order - return 200, retrying won't make the row appear
        logger.warn({ order_id }, "[payments/webhook] unrecognised order_id");
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      // Warn on amount mismatch (shouldn't happen - Razorpay ties payment to fixed-amount order)
      if (pendingTxn.amountPaise !== amount) {
        logger.warn(
          { expected: pendingTxn.amountPaise, received: amount, orderId: order_id },
          "[payments/webhook] amount mismatch between order and payment",
        );
      }

      // Single atomic CTE: claim the txn row AND credit the user.
      // If razorpay_payment_id is already set → claimed returns 0 rows → duplicate delivery.
      // If claimed returns email but users UPDATE returns 0 → CRITICAL (missing user).
      const result = await db.execute(sql`
        WITH claimed AS (
          UPDATE wallet_transactions
          SET type                = 'topup',
              amount_paise        = ${amount},
              razorpay_payment_id = ${paymentId}
          WHERE id = ${pendingTxn.id}
            AND razorpay_payment_id IS NULL
          RETURNING email
        ),
        credited AS (
          UPDATE users
          SET credits_balance_paise = credits_balance_paise + ${amount}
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
        logger.info({ paymentId }, "[payments/webhook] duplicate delivery, already processed");
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      if (credited_count === "0") {
        // Real money captured but no user row matched - manual intervention required.
        // Return 200 so Razorpay stops retrying (retrying won't fix a missing user row).
        logger.error(
          { email: pendingTxn.email, amount, paymentId, orderId: order_id },
          "[payments/webhook] CRITICAL: payment captured but no matching user - manual reconciliation required",
        );
        return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
      }

      logger.info({ email: pendingTxn.email, amount, paymentId }, "[payments/webhook] wallet credited");
    }

    // payment.failed
    if (webhookEvent.event === "payment.failed") {
      const { order_id } = webhookEvent.payload.payment.entity;

      // ne guard: never downgrade an already-successful topup row.
      // Out-of-order delivery (failed arriving after captured) is real - Razorpay
      // doesn't guarantee strict ordering across different event types.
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
      logger.error(formatApiError(req, err), "[payments/webhook] malformed JSON body");
      return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
    }
    if (err instanceof z.ZodError) {
      logger.error(formatApiError(req, err), "[payments/webhook] unrecognised payload shape");
      return NextResponse.json(ok({}, "acknowledged", 200), { status: 200 });
    }
    // DB/network failure - non-200 signals Razorpay to retry
    logger.error(formatApiError(req, err), "[payments/webhook POST]");
    return NextResponse.json(fail("Internal server error", 500), { status: 500 });
  }
}
