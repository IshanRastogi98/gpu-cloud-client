import type { BillingOverview } from '@/types/billing'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DollarSign, AlertCircle, CheckCircle2 } from 'lucide-react'

export function BillingSummary({
  overview,
  loading
}: {
  overview: BillingOverview | null
  loading: boolean
}) {
  if (loading || !overview) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-32 rounded-xl bg-white/5" />)}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      
      <Card className="bg-white/5 border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.05)]">
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-red-400 mb-2">
            <AlertCircle className="w-5 h-5" />
            <h3 className="font-semibold">Outstanding Balance</h3>
          </div>
          <div className="text-3xl font-bold text-white mt-4">
            ${overview.outstanding.toFixed(2)}
          </div>
          <p className="text-sm text-white/50 mt-1">Due immediately</p>
        </CardContent>
      </Card>

      <Card className="bg-white/5 border-white/10">
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-white/70 mb-2">
            <DollarSign className="w-5 h-5" />
            <h3 className="font-semibold">Total Spent</h3>
          </div>
          <div className="text-3xl font-bold text-white mt-4">
            ${overview.spent.toFixed(2)}
          </div>
          <p className="text-sm text-white/50 mt-1">Lifetime payments</p>
        </CardContent>
      </Card>
      
      <Card className="bg-white/5 border-white/10">
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-green-400 mb-2">
            <CheckCircle2 className="w-5 h-5" />
            <h3 className="font-semibold">Invoices Paid</h3>
          </div>
          <div className="text-3xl font-bold text-white mt-4">
            {overview.paid}
          </div>
          <p className="text-sm text-white/50 mt-1">Successfully settled</p>
        </CardContent>
      </Card>

    </div>
  )
}
