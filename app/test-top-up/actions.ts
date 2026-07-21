"use server";

import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import {
  users,
  walletTransactions,
  invoices,
  containers,
  containerHistory,
} from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function topUpBalance(amountPaise: number) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Unauthorized");
  const email = session.user.email;

  if (amountPaise === 0) return { success: true };

  try {
    if (amountPaise > 0) {
      // TOP-UP
      await db
        .update(users)
        .set({
          creditsBalancePaise: sql`${users.creditsBalancePaise} + ${amountPaise}`,
        })
        .where(eq(users.email, email));

      await db.insert(walletTransactions).values({
        email,
        type: "topup",
        amountPaise,
      });
    } else {
      // CONSUME (amountPaise is negative) - Mimicking closeOutContainer mech
      const billAmountPaise = Math.abs(amountPaise);
      const hourlyRatePaise = 2500; // ₹25/hr
      const elapsedHours = billAmountPaise / hourlyRatePaise;
      const elapsedMinutes = Math.max(1, Math.round(elapsedHours * 60));
      const gpuName = "default";
      const finalStatus = "stopped";
      const stoppedAt = new Date();

      // We need a dummy container ID to satisfy the foreign keys prior to the sequential execution
      const [row] = await db
        .insert(containers)
        .values({
          email,
          hostId: 1,
          gpuId: "0",
          status: "running",
          containerId: `test-consume-${Date.now()}`,
          startedAt: new Date(Date.now() - elapsedMinutes * 60000),
        })
        .returning();

      // Now exactly matching the mech from closeOutContainer, but running sequentially
      // since neon-http doesn't support stateful transactions
      await db
        .update(containers)
        .set({ status: finalStatus, stoppedAt })
        .where(eq(containers.id, row.id));

      let invoiceId: number | null = null;
      if (elapsedMinutes > 0) {
        await db
          .update(users)
          .set({
            usedComputeMinutes: sql`COALESCE(${users.usedComputeMinutes}, 0) + ${elapsedMinutes}`,
          })
          .where(eq(users.email, email));

        const [invoiceResult] = await db
          .insert(invoices)
          .values({
            email: row.email,
            containerId: row.id,
            containerName: row.containerId ?? `db-${row.id}`,
            gpu: gpuName,
            usageHours: elapsedHours,
            hourlyRate: hourlyRatePaise / 100, // stored as decimal for display
            billAmount: billAmountPaise / 100, // stored as decimal for display
            status: "unpaid",
          })
          .returning({ id: invoices.id });

        invoiceId = invoiceResult.id;

        await db
          .update(users)
          .set({
            creditsBalancePaise: sql`${users.creditsBalancePaise} - ${billAmountPaise}`,
          })
          .where(eq(users.email, email));

        await db.insert(walletTransactions).values({
          email: row.email,
          type: "debit",
          amountPaise: -billAmountPaise,
          relatedInvoiceId: invoiceId,
        });
      }

      // Every terminal container gets a history row, regardless of caller or billability
      await db.insert(containerHistory).values({
        email: row.email,
        containerId: row.id,
        containerName: row.containerId ?? `db-${row.id}`,
        gpu: gpuName,
        totalHours: elapsedHours,
        totalBill: billAmountPaise,
      });
    }

    revalidatePath("/test-top-up");
    revalidatePath("/billing");
    return { success: true };
  } catch (error) {
    console.error("Test top-up failed:", error);
    throw new Error("Failed to process action");
  }
}
