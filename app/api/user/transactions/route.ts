import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { walletTransactions } from "@/drizzle/schema";
import { eq, desc, sql } from "drizzle-orm";
import { logger, formatApiError } from "@/lib/logger";
import { ok, fail } from "@/types/api";
import { normalizeEmail } from "@/lib/user";
import { auth } from "../../auth/[...nextauth]/route";

export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const pageParam = searchParams.get("page") ?? "1";
    const page = Math.max(1, parseInt(pageParam, 10) || 1);
    const limit = 10;
    const offset = (page - 1) * limit;

    const email = normalizeEmail(session.user.email);

    // Run count and data fetch in parallel
    const [countResult, transactions] = await Promise.all([
      db
        .select({ count: sql<number>`cast(count(*) as integer)` })
        .from(walletTransactions)
        .where(eq(walletTransactions.email, email)),
      db
        .select()
        .from(walletTransactions)
        .where(eq(walletTransactions.email, email))
        .orderBy(desc(walletTransactions.createdAt))
        .limit(limit)
        .offset(offset),
    ]);

    const totalCount = countResult[0]?.count ?? 0;
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json(
      ok(
        {
          transactions,
          pagination: {
            page,
            limit,
            totalCount,
            totalPages,
          },
        },
        "Transactions fetched successfully",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[transactions GET]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
