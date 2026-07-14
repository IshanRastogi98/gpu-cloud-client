import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/types/api";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    const userResult = await db
      .select({ creditsBalanceCents: users.creditsBalanceCents })
      .from(users)
      .where(eq(users.email, session.user.email))
      .limit(1);

    if (!userResult.length)
      return Response.json(fail("User not found", 404), { status: 404 });

    return Response.json(
      ok(
        { creditsBalanceCents: Number(userResult[0].creditsBalanceCents) },
        "Balance fetched",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
