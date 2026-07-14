import { getUserByEmail, updateVerificationCodeUserEmail } from "@/lib/user";
import { fail, ok } from "@/types/api";
import { NextResponse } from "next/server";
import z from "zod";
import { sendVerificationEmail } from "@/lib/mailer";
import { createVerifyCode } from "@/lib/crypto";
import { logger, formatApiError } from "@/lib/logger";

const ResendVerifyEmailSchema = z.object({ email: z.email() });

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

    const { email } = parsed.data;

    const user = await getUserByEmail(email);

    if (user && !user.isVerified) {
      const isExpired =
        user.verifyCodeExpiry && user.verifyCodeExpiry < new Date();

      const verifyCode =
        isExpired || !user.verifyCode ? createVerifyCode() : user.verifyCode;

      if (!isExpired) {
        await sendVerificationEmail(email, user.name, verifyCode);
      } else {
        const verifyCodeExpiry = new Date(Date.now() + 15 * 60 * 1000);
        await updateVerificationCodeUserEmail(
          user,
          verifyCode,
          verifyCodeExpiry,
        );
        await sendVerificationEmail(email, user.name, verifyCode);
      }
    }

    return NextResponse.json(
      ok(
        null,
        "If an account requires verification, we've sent a verification email.",
        200,
      ),
      {
        status: 200,
      },
    );
  } catch (error) {
    logger.error(
      {
        err,
      },
      "[auth.verify.resend]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
