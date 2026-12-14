import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { sql, eq } from "drizzle-orm";
import { logger, formatApiError } from "@/lib/logger";
import { VerifyEmailSchema } from "@/lib/schemas/user.schema";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { normalizeEmail } from "@/lib/user";
import { RedisUnavailableError, safeRateLimit } from "@/lib/redis";
import { resolveRateLimitIp } from "@/lib/request-ip";
import { ok, fail } from "@/types/api";

const BodySchema = VerifyEmailSchema.extend({ email: z.string().email() });
const MAX_OTP_ATTEMPTS = 5;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = BodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const clientIp = resolveRateLimitIp(req, "verify");
    const ipAllowed = await safeRateLimit(
      `rate:otp-verify:ip:${clientIp}`,
      30,
      15 * 60,
      { failClosed: true },
    );
    if (!ipAllowed) {
      return NextResponse.json(
        fail("Too many verification attempts. Please try again in 15 minutes.", 429),
        { status: 429 },
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const { code } = parsed.data;

    // Atomic increment prevents parallel brute-force race beyond 5 attempts (F7)
    const updated = await db.execute<{
      email: string;
      verify_code: string | null;
      verify_code_attempts: number;
      verify_code_expiry: string | null;
      is_verified: boolean | null;
    }>(sql`
      UPDATE users
      SET verify_code_attempts = verify_code_attempts + 1
      WHERE lower(email) = ${email}
        AND verify_code_attempts < ${MAX_OTP_ATTEMPTS}
      RETURNING email, verify_code, verify_code_attempts, verify_code_expiry, is_verified;
    `);

    const row = updated.rows[0];
    if (!row) {
      const existing = await db
        .select({ verifyCodeAttempts: users.verifyCodeAttempts })
        .from(users)
        .where(sql`lower(${users.email}) = ${email}`)
        .limit(1);

      if (
        existing.length > 0 &&
        existing[0].verifyCodeAttempts >= MAX_OTP_ATTEMPTS
      ) {
        return NextResponse.json(
          fail(
            "Too many failed verification attempts. Account verification locked.",
            403,
          ),
          { status: 403 },
        );
      }

      return NextResponse.json(fail("Invalid verification request", 400), {
        status: 400,
      });
    }

    if (!row.verify_code || !row.verify_code_expiry) {
      return NextResponse.json(fail("Invalid verification request", 400), {
        status: 400,
      });
    }

    if (new Date(row.verify_code_expiry) < new Date()) {
      return NextResponse.json(
        fail("Verification code has expired. Request a new one.", 400),
        { status: 400 },
      );
    }

    const expectedBuf = Buffer.from(row.verify_code);
    const actualBuf = Buffer.from(code);
    const matches =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!matches) {
      return NextResponse.json(fail("Invalid verification code", 400), {
        status: 400,
      });
    }

    await db
      .update(users)
      .set({
        isVerified: true,
        verifyCode: null,
        verifyCodeExpiry: null,
        verifyCodeAttempts: 0,
      })
      .where(eq(users.email, row.email));

    return NextResponse.json(
      ok(null, "Email verified - you can now sign in"),
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof RedisUnavailableError) {
      return NextResponse.json(
        fail("Service temporarily unavailable. Please try again shortly.", 503),
        { status: 503, headers: { "Retry-After": "60" } },
      );
    }
    logger.error(formatApiError(req, err), "[verify]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
