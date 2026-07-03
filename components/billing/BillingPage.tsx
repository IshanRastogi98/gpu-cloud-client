"use client";
import { logger } from "@/lib/logger";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { CreditCard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BillingSummary } from "./BillingSummary";
import { InvoiceTable } from "./InvoiceTable";
import type { Invoice, BillingOverview } from "@/types/billing";

export function BillingPage() {
  const { data: session } = useSession();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchBilling = useCallback(async () => {
    if (!session?.user?.email) return;
    try {
      const res = await axios.get<
        ApiResponse<{ invoices: Invoice[]; overview: BillingOverview }>
      >(`/api/billing/user/${encodeURIComponent(session.user.email)}`);

      if (res.data?.success && res.data.data) {
        setInvoices(res.data.data.invoices ?? []);
        if (res.data.data.overview) setOverview(res.data.data.overview);
      } else {
        toast.error(res.data?.message || "Failed to fetch billing data");
      }
    } catch (err) {
      logger.error({ err: err }, '[BillingPage]');
      if (axios.isAxiosError(err)) {
        toast.error(
          err.response?.data?.message || "Failed to fetch billing data",
        );
      } else {
        toast.error("Failed to fetch billing data");
      }
    } finally {
      setLoading(false);
    }
  }, [session?.user?.email]);

  useEffect(() => {
    fetchBilling();
  }, [fetchBilling]);

  const unpaid = invoices.filter((i) => i.status === "unpaid");
  const paid = invoices.filter((i) => i.status === "paid");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
          <CreditCard className="w-8 h-8 text-violet-400" />
          Billing & Payments
        </h1>
        <p className="text-white/50 mt-2 text-lg">
          Manage your invoices and track usage costs.
        </p>
      </div>

      <BillingSummary overview={overview} loading={loading} />

      <Tabs defaultValue="unpaid" className="w-full">
        <TabsList className="grid w-full md:w-[400px] grid-cols-2 bg-white/5 border border-white/10 p-1 rounded-xl">
          <TabsTrigger
            value="unpaid"
            className="rounded-lg data-[state=active]:bg-violet-600 data-[state=active]:text-white"
          >
            Unpaid ({unpaid.length})
          </TabsTrigger>
          <TabsTrigger
            value="paid"
            className="rounded-lg data-[state=active]:bg-white/10 data-[state=active]:text-white"
          >
            Payment History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="unpaid" className="mt-6">
          <InvoiceTable
            invoices={unpaid}
            loading={loading}
            onPayment={fetchBilling}
          />
        </TabsContent>

        <TabsContent value="paid" className="mt-6">
          <InvoiceTable invoices={paid} loading={loading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
