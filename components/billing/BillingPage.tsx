"use client";
import { logger } from "@/lib/logger";
import axios from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { CreditCard } from "lucide-react";
import { getErrorMessage } from "@/lib/getErrorMessage";
import WalletSummary from "./WalletSummary";
import { TopUpModal } from "./TopUpModal";
import { WalletTransaction } from "@/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { WalletTransactionTable } from "./WalletTransactionTable";

export function BillingPage() {
  const { data: session } = useSession();
  const [balance, setBalance] = useState<number>(0);
  const [usedComputeMinutes, setUsedComputeMinutes] = useState<number>(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);

  const fetchBilling = useCallback(async () => {
    if (!session?.user?.email) return;
    try {
      const [balanceRes, usedComputeMinutesRes] = await Promise.allSettled([
        axios.get<ApiResponse<{ creditsBalancePaise: number }>>(
          `/api/user/balance`,
        ),
        axios.get<ApiResponse<{ usedComputeMinutes: number }>>(
          `/api/user/total-compute-minutes`,
        ),
      ]);

      const balanceError = getErrorMessage(balanceRes);
      if (!balanceError && balanceRes.status === "fulfilled") {
        setBalance(balanceRes.value.data.data?.creditsBalancePaise ?? 0);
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
              ? balanceRes.value.data.data?.creditsBalancePaise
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

  const fetchTransactions = useCallback(
    async (pageNum: number) => {
      if (!session?.user?.email) return;
      try {
        setLoadingTransactions(true);
        const res = await axios.get<
          ApiResponse<{
            transactions: WalletTransaction[];
            pagination: { totalPages: number };
          }>
        >(`/api/user/transactions?page=${pageNum}`);

        setTransactions(res.data.data?.transactions ?? []);
        setTotalPages(res.data.data?.pagination?.totalPages ?? 1);
      } catch (err: any) {
        toast.error("Failed to fetch transactions page");
      } finally {
        setLoadingTransactions(false);
      }
    },
    [session?.user?.email],
  );

  useEffect(() => {
    fetchBilling();
  }, [fetchBilling]);

  useEffect(() => {
    fetchTransactions(page);
  }, [page, fetchTransactions]);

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
        onTopUp={() => setIsTopUpOpen(true)}
      />

      <TopUpModal
        isOpen={isTopUpOpen}
        onClose={() => setIsTopUpOpen(false)}
        onSuccess={fetchBilling}
      />

      <Tabs defaultValue="transactions" className="w-full">
        <TabsList className="grid w-full md:w-[400px] grid-cols-2 bg-white/5 border border-white/10 p-1 rounded-xl">
          <TabsTrigger
            value="transactions"
            className="rounded-lg data-[state=active]:bg-violet-600 data-[state=active]:text-white"
          >
            Transactions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="mt-6">
          <WalletTransactionTable
            transactions={transactions}
            loading={loadingTransactions}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
