"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import axios from "axios";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/getErrorMessage";
import type { ApiResponse } from "@/types/api";
import type { WalletTransaction } from "@/types";
import WalletSummary from "./WalletSummary";
import { TopUpModal } from "./TopUpModal";
import { WalletTransactionTable } from "./WalletTransactionTable";

export function BillingPage() {
  const { data: session } = useSession();
  const [balance, setBalance] = useState<number>(0);
  const [debtPaise, setDebtPaise] = useState<number>(0);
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
        axios.get<
          ApiResponse<{ creditsBalancePaise: number; debtPaise?: number }>
        >("/api/user/balance"),
        axios.get<ApiResponse<{ usedComputeMinutes: number }>>(
          "/api/user/total-compute-minutes",
        ),
      ]);

      const balanceError = getErrorMessage(balanceRes);
      if (!balanceError && balanceRes.status === "fulfilled") {
        setBalance(balanceRes.value.data.data?.creditsBalancePaise ?? 0);
        setDebtPaise(balanceRes.value.data.data?.debtPaise ?? 0);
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
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to fetch billing data";
      logger.error(
        { message },
        "[BillingPage] Critical failure in data initialization",
      );
      toast.error(message);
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
      } catch (err: unknown) {
        logger.error({ err }, "[BillingPage.fetchTransactions]");
        toast.error("Failed to fetch transactions page");
      } finally {
        setLoadingTransactions(false);
      }
    },
    [session?.user?.email],
  );

  useEffect(() => {
    if (!session?.user?.email) return;
    let active = true;
    Promise.allSettled([
      axios.get<
        ApiResponse<{ creditsBalancePaise: number; debtPaise?: number }>
      >("/api/user/balance"),
      axios.get<ApiResponse<{ usedComputeMinutes: number }>>(
        "/api/user/total-compute-minutes",
      ),
    ])
      .then(([balanceRes, usedComputeMinutesRes]) => {
        if (!active) return;
        const balanceError = getErrorMessage(balanceRes);
        if (!balanceError && balanceRes.status === "fulfilled") {
          setBalance(balanceRes.value.data.data?.creditsBalancePaise ?? 0);
          setDebtPaise(balanceRes.value.data.data?.debtPaise ?? 0);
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
      })
      .catch((err: unknown) => {
        logger.error({ err }, "[BillingPage] Failed to initialize billing");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user?.email]);

  useEffect(() => {
    if (!session?.user?.email) return;
    let active = true;
    axios
      .get<
        ApiResponse<{
          transactions: WalletTransaction[];
          pagination: { totalPages: number };
        }>
      >(`/api/user/transactions?page=${page}`)
      .then((res) => {
        if (!active) return;
        setTransactions(res.data.data?.transactions ?? []);
        setTotalPages(res.data.data?.pagination?.totalPages ?? 1);
      })
      .catch((err: unknown) => {
        logger.error({ err }, "[BillingPage.fetchTransactions]");
        if (active) toast.error("Failed to fetch transactions page");
      })
      .finally(() => {
        if (active) setLoadingTransactions(false);
      });
    return () => {
      active = false;
    };
  }, [page, session?.user?.email]);

  const kpis = useMemo(() => {
    const creditsPaise = transactions
      .filter((t) => t.type === "topup")
      .reduce((sum, t) => sum + Math.abs(t.amountPaise), 0);
    const debitsPaise = transactions
      .filter((t) => t.type === "debit")
      .reduce((sum, t) => sum + Math.abs(t.amountPaise), 0);
    const pendingCount = transactions.filter((t) => t.type === "pending").length;
    return { creditsPaise, debitsPaise, pendingCount };
  }, [transactions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.03em] text-zinc-50">
          Billing
        </h1>
        <p className="mt-1 text-[13px] text-zinc-400">
          Manage your wallet credits, compute usage, and transaction history.
        </p>
      </div>

      <WalletSummary
        balance={balance}
        debtPaise={debtPaise}
        usedComputeMinutes={usedComputeMinutes}
        loading={loading}
        onTopUp={() => setIsTopUpOpen(true)}
      />

      {/* 3 KPI cards matching sample_billing_final_proposed */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Credits added (page)</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            ₹{(kpis.creditsPaise / 100).toFixed(2)}
          </div>
          <div className="mt-1.5 text-xs text-[#65e6a4]">Razorpay top-ups</div>
        </div>

        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Compute charges (page)</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            ₹{(kpis.debitsPaise / 100).toFixed(2)}
          </div>
          <div className="mt-1.5 text-xs text-zinc-500">
            Containers &amp; jobs
          </div>
        </div>

        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Pending payments</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {kpis.pendingCount}
          </div>
          <div className="mt-1.5 text-xs text-zinc-500">
            {kpis.pendingCount === 0
              ? "All settlements cleared"
              : "Awaiting confirmation"}
          </div>
        </div>
      </div>

      <TopUpModal
        isOpen={isTopUpOpen}
        onClose={() => setIsTopUpOpen(false)}
        onSuccess={() => {
          fetchBilling();
          fetchTransactions(page);
        }}
      />

      <section className="gpu-panel rounded-[16px] p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-100">
              Transaction history
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Ledger entries for wallet top-ups, compute debits, and refunds.
            </p>
          </div>
        </div>

        <WalletTransactionTable
          transactions={transactions}
          loading={loadingTransactions}
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
