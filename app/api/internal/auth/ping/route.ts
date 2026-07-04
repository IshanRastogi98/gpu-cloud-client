import { NextResponse } from "next/server";
import { fail, ok } from "@/types";
import { logger } from "@/lib/logger";

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    const expectedAuth = `Bearer ${process.env.AGENT_SECRET}`;
    if (!authHeader || authHeader !== expectedAuth) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }
    return NextResponse.json(
      ok({ ok: true }, "Authenticated Successfully", 200),
      { status: 200 },
    );
  } catch (error) {
    logger.error({ error }, "[internal/auth/ping GET]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
