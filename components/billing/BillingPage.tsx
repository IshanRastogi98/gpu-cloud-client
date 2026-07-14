"use client";
import { logger } from "@/lib/logger";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { CreditCard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InvoiceTable } from "./InvoiceTable";
import type { Invoice, BillingOverview } from "@/types/billing";
import { getErrorMessage } from "@/lib/getErrorMessage";
import WalletSummary from "./WalletSummary";

export function BillingPage() {
  const { data: session } = useSession();
  // const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [balance, setBalance] = useState<number>(0);
  const [usedComputeMinutes, setUsedComputeMinutes] = useState<number>(0);
  // const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchBilling = useCallback(async () => {
    if (!session?.user?.email) return;
    try {
      const [
        balanceRes,
        //  walletRes,
        // invoicesRes
        usedComputeMinutesRes,
      ] = await Promise.allSettled([
        //   axios.get<
        //     ApiResponse<{ invoices: Invoice[]; overview: BillingOverview }>
        //   >(`/api/billing/user/${encodeURIComponent(session.user.email)}`),
        axios.get<ApiResponse<{ creditsBalanceCents: number }>>(
          `/api/user/balance`,
        ),
        axios.get<ApiResponse<{ usedComputeMinutes: number }>>(
          `/api/user/total-compute-minutes`,
        ),
      ]);

      const balanceError = getErrorMessage(balanceRes);
      if (!balanceError && balanceRes.status === "fulfilled") {
        setBalance(balanceRes.value.data.data?.creditsBalanceCents ?? 0);
      }

      const usedComputeMinutesError = getErrorMessage(usedComputeMinutesRes);
      if (
        !usedComputeMinutesError &&
        usedComputeMinutesRes.status === "fulfilled"
      ) {
        setUsedComputeMinutes(
          usedComputeMinutesRes.value.data.data?.usedComputeMinutes ?? 0,
        );
      }
      logger.info(
        {
          balanceFetched:
            !balanceError && balanceRes.status === "fulfilled"
              ? balanceRes.value.data.data?.creditsBalanceCents
              : "Failed",
          usedComputeMinutesFetched:
            !usedComputeMinutesError &&
            usedComputeMinutesRes.status === "fulfilled"
              ? usedComputeMinutesRes.value.data.data?.usedComputeMinutes
              : "Failed",
          errors: { balanceError, usedComputeMinutesError },
        },
        "[BillingPage] Fetched data summary",
      );
    } catch (err: any) {
      logger.error(
        { message: err.message },
        "[BillingPage] Critical failure in data initialization",
      );
      toast.error(err.message || "Failed to fetch billing data");
    } finally {
      setLoading(false);
    }
  }, [session?.user?.email]);

  useEffect(() => {
    fetchBilling();
  }, [fetchBilling]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
          <CreditCard className="w-8 h-8 text-violet-400" />
          Wallet and Billing
        </h1>
        <p className="text-white/50 mt-2 text-lg">
          Manage your wallet balance, transactions and track usage costs at one
          place.
        </p>
      </div>

      <WalletSummary
        balance={balance}
        usedComputeMinutes={usedComputeMinutes}
        loading={loading}
      />

      {/* <Tabs defaultValue="unpaid" className="w-full">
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
      </Tabs> */}
    </div>
  );
}
