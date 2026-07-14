import { NextResponse } from "next/server";
import { fail, ok } from "@/types";
import { logger, formatApiError } from "@/lib/logger";

export async function GET(req: Request) {
  try {
    const { verifyHostToken } = await import("@/lib/jwt");
    const valid = verifyHostToken(req, "/api/internal/auth/ping");

    if (!valid) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    return NextResponse.json(
      ok({ ok: true }, "Authenticated successfully", 200),
      { status: 200 },
    );
  } catch (error) {
    logger.error(
      {
        err,
      },
      "[internal/auth/ping GET]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
