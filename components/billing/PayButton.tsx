'use client'

import { logger } from "@/lib/logger";
import { useState } from 'react'
import { Button }   from '@/components/ui/button'
import { toast }    from 'sonner'
import axios from 'axios'
import type { ApiResponse } from '@/types/api'

export function PayButton({
  invoiceId,
  amount,
  onPaid
}: {
  invoiceId: number
  amount: number
  onPaid: () => void
}) {
  const [loading, setLoading] = useState(false)

  const handlePay = async () => {
    setLoading(true)
    
    // In a real app, this would open Stripe/PayPal checkout.
    // For this prototype, we simulate a successful payment API call.
    
    try {
      const res = await axios.post<ApiResponse>(`/api/billing/pay/${invoiceId}`)
      
      if (res.data?.success) {
        toast.success(`Payment of $${amount.toFixed(2)} successful!`)
        onPaid()
      } else {
        toast.error(res.data?.message || 'Payment failed')
      }
    } catch (err) {
      logger.error({ err: err }, '[PayButton]');
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Payment failed')
      } else {
        toast.error('An unexpected error occurred during payment')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button 
      size="sm" 
      onClick={handlePay} 
      disabled={loading}
      className="bg-zinc-100 hover:bg-zinc-200 text-zinc-950 h-7 px-3 text-xs font-semibold"
    >
      {loading ? 'Processing...' : 'Pay Now'}
    </Button>
  )
}
