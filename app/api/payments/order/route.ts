import { NextResponse } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/types/api";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { walletTransactions } from "@/drizzle/schema";
import { eq, and, gt } from "drizzle-orm";
import { razorpay } from "@/lib/razorpay";
import { normalizeEmail } from "@/lib/user";

const OrderSchema = z.object({
  amountPaise: z
    .number()
    .int()
    .min(5000, "Minimum top-up is ₹50")
    .max(10000000, "Maximum top-up is ₹1,00,000"),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(fail("Invalid JSON body", 400), {
        status: 400,
      });
    }
    const parsed = OrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { amountPaise } = parsed.data;
    const email = normalizeEmail(session.user.email);

    // Per-user cooldown: block if there's already a pending txn created in the last 60s.
    // Prevents button-mashing from flooding Razorpay with open orders.
    const cooldownSince = new Date(Date.now() - 60_000);
    const recentPending = await db
      .select({ id: walletTransactions.id })
      .from(walletTransactions)
      .where(
        and(
          eq(walletTransactions.email, email),
          eq(walletTransactions.type, "pending"),
          gt(walletTransactions.createdAt, cooldownSince),
        ),
      )
      .limit(1);

    if (recentPending.length > 0) {
      return NextResponse.json(
        fail(
          "A top-up is already in progress. Please wait a moment before trying again.",
          429,
        ),
        { status: 429 },
      );
    }

    // Create order on Razorpay — this is server-side only; secret never leaves here
    const receipt = `topup_${email.slice(0, 12)}_${Date.now()}`;
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt,
    });

    // Reserve intent in DB — balance is only credited by the webhook, never here
    await db.insert(walletTransactions).values({
      email,
      type: "pending",
      amountPaise,
      razorpayOrderId: order.id,
    });

    logger.info(
      { email, orderId: order.id, amountPaise },
      "[payments/order] order created",
    );

    return NextResponse.json(
      ok(
        {
          orderId: order.id,
          amountPaise,
          currency: "INR",
          keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        },
        "Order created",
        201,
      ),
      { status: 201 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[payments/order POST]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
