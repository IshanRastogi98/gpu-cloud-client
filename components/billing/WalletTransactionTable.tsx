import { useState } from "react";
import type { Invoice, WalletTransaction } from "@/types/billing";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import renderTypeBadge from "./TransactionBadge";

export function WalletTransactionTable({
  transactions,
  loading,
  page,
  totalPages,
  onPageChange,
}: {
  transactions: WalletTransaction[];
  loading: boolean;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg bg-white/5" />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
        No transactions found. Top Up or Consume to see here new transactions.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
      <Table>
        <TableHeader className="bg-white/5 border-b border-white/10 hover:bg-transparent">
          <TableRow className="border-none hover:bg-transparent">
            <TableHead className="text-white/50">Txn ID</TableHead>
            <TableHead className="text-white/50">Date</TableHead>
            <TableHead className="text-white/50">Type</TableHead>
            <TableHead className="text-white/50">Payment / Order Ref</TableHead>
            <TableHead className="text-right text-white/50">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((txn) => {
            const isDebit = txn.type === "debit";
            const amountInRupees = (Math.abs(txn.amountPaise) / 100).toFixed(2);
            const formattedAmount = `${txn.amountPaise < 0 ? "-" : "+"}₹${amountInRupees}`;

            return (
              <TableRow
                key={txn.id}
                className="border-b border-white/5 hover:bg-white/5 transition-colors"
              >
                {/* Txn ID */}
                <TableCell className="font-mono text-xs text-white/80">
                  #{txn.id}
                </TableCell>

                {/* Date */}
                <TableCell className="text-white/70 text-sm">
                  {format(new Date(txn.createdAt), "MMM d, yyyy · HH:mm")}
                </TableCell>

                {/* Type Status */}
                <TableCell>{renderTypeBadge(txn.type)}</TableCell>

                {/* Razorpay Ref / Direct Identifier */}
                <TableCell className="text-xs font-mono text-white/50">
                  {txn.razorpayPaymentId ? (
                    <span
                      title={`Payment ID: ${txn.razorpayPaymentId}`}
                      className="text-white/80"
                    >
                      {txn.razorpayPaymentId}
                    </span>
                  ) : txn.razorpayOrderId ? (
                    <span
                      title={`Order ID: ${txn.razorpayOrderId}`}
                      className="text-white/40"
                    >
                      {txn.razorpayOrderId}
                    </span>
                  ) : (
                    <span className="text-white/30 italic">Direct Wallet</span>
                  )}
                </TableCell>

                {/* Amount */}
                <TableCell
                  className={`text-right font-medium font-mono text-sm ${
                    isDebit
                      ? "text-rose-400"
                      : txn.type === "failed"
                        ? "text-white/40 line-through"
                        : "text-emerald-400"
                  }`}
                >
                  {formattedAmount}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="py-4 border-t border-white/10">
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page > 1) onPageChange(page - 1);
                  }}
                  className={
                    page <= 1
                      ? "pointer-events-none opacity-50 text-white/50"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }
                />
              </PaginationItem>

              <PaginationItem>
                <span className="text-sm text-white/50 px-4">
                  Page {page} of {totalPages}
                </span>
              </PaginationItem>

              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page < totalPages) onPageChange(page + 1);
                  }}
                  className={
                    page >= totalPages
                      ? "pointer-events-none opacity-50 text-white/50"
                      : "text-white/70 hover:text-white hover:bg-white/10"
                  }
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </div>
  );
}
