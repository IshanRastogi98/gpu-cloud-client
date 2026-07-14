import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { invoices } from "@/drizzle/schema";
import { eq, and } from "drizzle-orm";
import { ok, fail } from "@/types/api";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { id } = await params;
  const invoiceId = Number(id);
  if (isNaN(invoiceId))
    return Response.json(fail("Invalid invoice ID", 400), { status: 400 });

  try {
    const updated = await db
      .update(invoices)
      .set({ status: "paid", paidAt: new Date() })
      .where(
        and(
          eq(invoices.id, invoiceId),
          eq(invoices.email, session.user.email), // owns it
          eq(invoices.status, "unpaid"), // can't re-pay
        ),
      )
      .returning();

    if (!updated.length) {
      return Response.json(fail("Invoice not found or already paid", 404), {
        status: 404,
      });
    }

    return Response.json(ok(null, "Invoice paid"), { status: 200 });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[billing/pay]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
