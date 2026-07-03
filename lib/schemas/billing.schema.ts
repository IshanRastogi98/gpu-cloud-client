import { z } from 'zod'

export const PayBillSchema = z.object({
  invoiceId: z.number().int().positive()
})

export type PayBillInput = z.infer<typeof PayBillSchema>
