"use server";

import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { users, walletTransactions, invoices, containers, containerHistory } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function topUpBalance(amountCents: number) {
  const session = await auth();
  if (!session?.user?.email) throw new Error("Unauthorized");
  const email = session.user.email;

  if (amountCents === 0) return { success: true };

  try {
    if (amountCents > 0) {
      // TOP-UP
      await db
        .update(users)
        .set({
          creditsBalanceCents: sql`${users.creditsBalanceCents} + ${amountCents}`,
        })
        .where(eq(users.email, email));

      await db.insert(walletTransactions).values({
        email,
        type: "topup",
        amountCents,
      });
    } else {
      // CONSUME (amountCents is negative) - Mimicking closeOutContainer mech
      const billAmountCents = Math.abs(amountCents);
      const billAmount = billAmountCents / 100;
      const hourlyRate = 0.25;
      const elapsedHours = billAmount / hourlyRate;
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
            hourlyRate: hourlyRate,
            billAmount: billAmount,
            status: "unpaid",
          })
          .returning({ id: invoices.id });
          
        invoiceId = invoiceResult.id;

        await db
          .update(users)
          .set({
            creditsBalanceCents: sql`${users.creditsBalanceCents} - ${billAmountCents}`,
          })
          .where(eq(users.email, email));

        await db
          .insert(walletTransactions)
          .values({
            email: row.email,
            type: "debit",
            amountCents: -billAmountCents,
            relatedInvoiceId: invoiceId,
          });
      }

      // Every terminal container gets a history row, regardless of caller or billability
      await db
        .insert(containerHistory)
        .values({
          email: row.email,
          containerId: row.id,
          containerName: row.containerId ?? `db-${row.id}`,
          gpu: gpuName,
          totalHours: elapsedHours,
          totalBill: billAmount,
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
