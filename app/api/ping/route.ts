import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { logger, formatApiError } from "@/lib/logger";

export async function GET(req: Request) {
  const deep = new URL(req.url).searchParams.get("deep") === "1";
  if (!deep) {
    return NextResponse.json(ok({ ok: true }, "Ping successful", 200), {
      status: 200,
    });
  }

  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json(
      ok({ ok: true, db: "connected" }, "Health check passed", 200),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[ping?deep=1]");
    return NextResponse.json(fail("Database unreachable", 503), {
      status: 503,
    });
  }
}
