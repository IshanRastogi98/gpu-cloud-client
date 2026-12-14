import {
  getUserByEmail,
  normalizeEmail,
  updateVerificationCodeUserEmail,
} from "@/lib/user";
import { fail, ok } from "@/types/api";
import { NextResponse } from "next/server";
import z from "zod";
import { sendVerificationEmail } from "@/lib/mailer";
import { createVerifyCode } from "@/lib/crypto";
import { logger, formatApiError } from "@/lib/logger";
import { safeRateLimit } from "@/lib/redis";

const ResendVerifyEmailSchema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ResendVerifyEmailSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const allowed = await safeRateLimit(`rate:otp-resend:${email}`, 3, 15 * 60);
    if (!allowed) {
      return NextResponse.json(
        fail("Too many resend requests. Please try again in 15 minutes.", 429),
        { status: 429 },
      );
    }

    const user = await getUserByEmail(email);

    if (user && !user.isVerified && user.verifyCodeAttempts < 5) {
      const isExpired =
        !user.verifyCodeExpiry || user.verifyCodeExpiry < new Date();

      const verifyCode =
        isExpired || !user.verifyCode ? createVerifyCode() : user.verifyCode;

      if (isExpired || !user.verifyCode) {
        const verifyCodeExpiry = new Date(Date.now() + 15 * 60 * 1000);
        await updateVerificationCodeUserEmail(
          user,
          verifyCode,
          verifyCodeExpiry,
        );
      }

      await sendVerificationEmail(user.email, user.name, verifyCode);
    }

    return NextResponse.json(
      ok(
        null,
        "If an account requires verification, we've sent a verification email.",
        200,
      ),
      { status: 200 },
    );
  } catch (error) {
    logger.error(formatApiError(req, error), "[auth.verify.resend]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
