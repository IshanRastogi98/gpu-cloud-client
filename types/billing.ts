export type InvoiceStatus = "unpaid" | "paid";

export interface Invoice {
  id: number;
  container: string;
  gpu: string;
  hours: number;
  rate: number;
  bill: number;
  status: InvoiceStatus;
  createdAt: string;
  paidAt: string | null;
}

export interface BillingOverview {
  outstanding: number;
  paid: number;
  spent: number;
  rows: Invoice[];
}

export interface ActiveBilling {
  container: string;
  gpu: string;
  hours: number;
  rate: number;
  bill: number;
  status: string;
}

export interface BillingHistory {
  id: number;
  container: string;
  gpu: string;
  hours: number;
  bill: number;
  deletedAt: string;
}

export interface WalletTransaction {
  id: number;
  email: string;
  type: "pending" | "topup" | "debit" | "refund" | "failed" | string;
  amountPaise: number;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  createdAt: string | Date;
}
