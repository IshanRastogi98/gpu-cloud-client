import { format } from "date-fns";
import type { WalletTransaction } from "@/types/billing";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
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
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-[10px] bg-zinc-900" />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="rounded-[12px] border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
        No transactions found. Add credits or run compute to see entries here.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[12px] border border-zinc-800 bg-[#0d0d10]">
      <Table>
        <TableHeader className="border-b border-zinc-800 bg-zinc-900/50">
          <TableRow className="border-none hover:bg-transparent">
            <TableHead className="text-xs text-zinc-400">Txn ID</TableHead>
            <TableHead className="text-xs text-zinc-400">Date</TableHead>
            <TableHead className="text-xs text-zinc-400">Type</TableHead>
            <TableHead className="text-xs text-zinc-400">
              Payment / Order Ref
            </TableHead>
            <TableHead className="text-right text-xs text-zinc-400">
              Amount
            </TableHead>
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
                className="border-b border-zinc-800/80 hover:bg-zinc-900/40"
              >
                <TableCell className="font-mono text-xs text-zinc-300">
                  #{txn.id}
                </TableCell>
                <TableCell className="text-xs text-zinc-300">
                  {format(new Date(txn.createdAt), "MMM d, yyyy · HH:mm")}
                </TableCell>
                <TableCell>{renderTypeBadge(txn.type)}</TableCell>
                <TableCell className="font-mono text-xs text-zinc-500">
                  {txn.razorpayPaymentId ? (
                    <span
                      title={`Payment ID: ${txn.razorpayPaymentId}`}
                      className="text-zinc-300"
                    >
                      {txn.razorpayPaymentId}
                    </span>
                  ) : txn.razorpayOrderId ? (
                    <span
                      title={`Order ID: ${txn.razorpayOrderId}`}
                      className="text-zinc-400"
                    >
                      {txn.razorpayOrderId}
                    </span>
                  ) : (
                    <span className="italic text-zinc-600">Direct Wallet</span>
                  )}
                </TableCell>
                <TableCell
                  className={`text-right font-mono text-sm font-medium tabular-nums ${
                    isDebit
                      ? "text-red-400"
                      : txn.type === "failed"
                        ? "text-zinc-500 line-through"
                        : "text-[#65e6a4]"
                  }`}
                >
                  {formattedAmount}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {totalPages > 1 && (
        <div className="border-t border-zinc-800 py-3">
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
                      ? "pointer-events-none opacity-50 text-zinc-500"
                      : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
                  }
                />
              </PaginationItem>
              <PaginationItem>
                <span className="px-4 text-xs text-zinc-400">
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
                      ? "pointer-events-none opacity-50 text-zinc-500"
                      : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100"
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
