"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { topUpBalance } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, MinusCircle, PlusCircle } from "lucide-react";
import { notFound } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WalletTransactionTable } from "@/components/billing/WalletTransactionTable";
import { ApiResponse, WalletTransaction } from "@/types";
import { useSession } from "next-auth/react";
import axios from "axios";

export default function TestTopUpPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  const { data: session } = useSession();
  if (!session?.user) notFound();
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingTransactions, setLoadingTransactions] = useState(true);

  const [loading, setLoading] = useState(false);
  const [customTopUp, setCustomTopUp] = useState("");
  const [customConsume, setCustomConsume] = useState("");

  const handleAction = async (amountPaise: number) => {
    setLoading(true);
    try {
      await topUpBalance(amountPaise);
      toast.success(
        `Successfully ${amountPaise > 0 ? "added" : "consumed"} ${Math.abs(amountPaise)} paise (₹${(Math.abs(amountPaise) / 100).toFixed(0)})`,
      );
    } catch (error: any) {
      toast.error(error.message || "Action failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCustomTopUp = () => {
    const val = parseInt(customTopUp, 10);
    if (isNaN(val) || val <= 0)
      return toast.error("Enter a valid positive number");
    handleAction(val);
    setCustomTopUp("");
  };

  const handleCustomConsume = () => {
    const val = parseInt(customConsume, 10);
    if (isNaN(val) || val <= 0)
      return toast.error("Enter a valid positive number");
    handleAction(-val);
    setCustomConsume("");
  };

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
    fetchTransactions(page);
  }, [page, fetchTransactions]);

  return (
    <div className="container max-w-4xl py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Wallet className="w-8 h-8 text-violet-400" />
          Test Top-Up & Consumption
        </h1>
        <p className="text-white/50 mt-2">
          Use this page to manually adjust your balance for testing purposes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Top Up Card */}
        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-green-400 flex items-center gap-2">
              <PlusCircle className="w-5 h-5" />
              Add Credits (Paise)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-4 flex-wrap">
              {[500, 2500, 5000].map((val) => (
                <Button
                  key={`add-${val}`}
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleAction(val)}
                  className="border-green-500/50 text-green-400 hover:bg-green-500/10 hover:text-green-300"
                >
                  +₹{val / 100}
                </Button>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Custom amount (paise)..."
                value={customTopUp}
                onChange={(e) => setCustomTopUp(e.target.value)}
                className="bg-white/5 border-white/10"
              />
              <Button
                disabled={loading || !customTopUp}
                onClick={handleCustomTopUp}
                className="bg-green-600 hover:bg-green-500 text-white"
              >
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Consume Card */}
        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-red-400 flex items-center gap-2">
              <MinusCircle className="w-5 h-5" />
              Consume Credits (Paise)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex gap-4 flex-wrap">
              {[500, 2500, 5000].map((val) => (
                <Button
                  key={`sub-${val}`}
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleAction(-val)}
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  -₹{val / 100}
                </Button>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Custom amount (paise)..."
                value={customConsume}
                onChange={(e) => setCustomConsume(e.target.value)}
                className="bg-white/5 border-white/10"
              />
              <Button
                disabled={loading || !customConsume}
                onClick={handleCustomConsume}
                className="bg-red-600 hover:bg-red-500 text-white"
              >
                Consume
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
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
