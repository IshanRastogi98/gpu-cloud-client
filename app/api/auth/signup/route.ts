import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { RegisterSchema } from "@/lib/schemas/user.schema";
import { getUserByEmail, createUser, normalizeEmail } from "@/lib/user";
import { createVerifyCode, hashPassword } from "@/lib/crypto";
import { sendVerificationEmail } from "@/lib/mailer";
import { RedisUnavailableError, safeRateLimit } from "@/lib/redis";
import { resolveRateLimitIp } from "@/lib/request-ip";
import { ok, fail } from "@/types/api";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const clientIp = resolveRateLimitIp(req, "signup");
    const allowed = await safeRateLimit(
      `rate:signup:ip:${clientIp}`,
      10,
      15 * 60,
      { failClosed: true },
    );
    if (!allowed) {
      return NextResponse.json(
        fail("Too many signup attempts. Please try again in 15 minutes.", 429),
        { status: 429 },
      );
    }

    const { name, password } = parsed.data;
    const email = normalizeEmail(parsed.data.email);

    const existing = await getUserByEmail(email);
    if (existing && existing.provider === "credentials") {
      return NextResponse.json(fail("Email already registered", 409), {
        status: 409,
      });
    } else if (existing) {
      return NextResponse.json(
        fail(
          "Account already exists. Kindly login with the appropriate Provider.",
          409,
        ),
        { status: 409 },
      );
    }

    const hashed = await hashPassword(password);
    const verifyCode = createVerifyCode();
    const verifyCodeExpiry = new Date(Date.now() + 15 * 60 * 1000);

    await createUser({
      name,
      email,
      password: hashed,
      verifyCode,
      verifyCodeExpiry,
    });

    try {
      await sendVerificationEmail(email, name, verifyCode);
    } catch (mailErr) {
      logger.error(
        formatApiError(req, mailErr),
        "[signup] Verification email delivery failed after user creation",
      );
    }

    return NextResponse.json(
      ok(
        { email },
        "Account created - check your email for the verification code. Expires in 15 minutes.",
        201,
      ),
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof RedisUnavailableError) {
      return NextResponse.json(
        fail("Service temporarily unavailable. Please try again shortly.", 503),
        { status: 503, headers: { "Retry-After": "60" } },
      );
    }
    logger.error(formatApiError(req, err), "[signup]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
