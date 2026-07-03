import { useState } from 'react'
import type { Invoice } from '@/types/billing'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge }    from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { format }   from 'date-fns'
import { PayButton } from './PayButton'

export function InvoiceTable({
  invoices,
  loading,
  onPayment
}: {
  invoices: Invoice[]
  loading: boolean
  onPayment?: () => void
}) {
  if (loading && invoices.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg bg-white/5" />)}
      </div>
    )
  }

  if (invoices.length === 0) {
    return (
      <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
        No invoices found in this category.
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
      <Table>
        <TableHeader className="bg-white/5 border-b border-white/10 hover:bg-transparent">
          <TableRow className="border-none hover:bg-transparent">
            <TableHead className="text-white/50">Container</TableHead>
            <TableHead className="text-white/50">GPU</TableHead>
            <TableHead className="text-white/50 text-right">Usage</TableHead>
            <TableHead className="text-white/50 text-right">Amount</TableHead>
            <TableHead className="text-white/50">Date</TableHead>
            <TableHead className="text-right text-white/50">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((inv) => (
            <TableRow key={inv.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
              <TableCell className="font-medium text-white">{inv.container}</TableCell>
              <TableCell className="text-white/70">{inv.gpu}</TableCell>
              <TableCell className="text-right text-white/70">{inv.hours.toFixed(2)} hrs</TableCell>
              <TableCell className="text-right font-medium text-white">${inv.bill.toFixed(2)}</TableCell>
              <TableCell className="text-white/50">{format(new Date(inv.createdAt), 'MMM d, yyyy')}</TableCell>
              <TableCell className="text-right">
                {inv.status === 'paid' ? (
                  <Badge variant="outline" className="border-green-500/50 text-green-400 bg-green-500/10">Paid</Badge>
                ) : (
                  <div className="flex items-center justify-end gap-3">
                    <span className="text-red-400 font-medium text-sm">Due</span>
                    {onPayment && <PayButton invoiceId={inv.id} amount={inv.bill} onPaid={onPayment} />}
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
