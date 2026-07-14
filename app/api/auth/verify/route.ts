import { logger, formatApiError } from "@/lib/logger";
import { VerifyEmailSchema } from "@/lib/schemas/user.schema";
import { verifyUserEmail } from "@/lib/user";
import { ok, fail } from "@/types/api";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "../[...nextauth]/route";

const BodySchema = VerifyEmailSchema.extend({ email: z.email() });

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

    const { email, code } = parsed.data;

    if (!(await verifyUserEmail(email, code))) {
      return NextResponse.json(fail("Invalid or expired code", 400), {
        status: 400,
      });
    }

    return NextResponse.json(ok(null, "Email verified - you can now sign in"), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[verify]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
