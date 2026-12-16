import type { Metadata } from "next";
import { BillingPage } from "@/components/billing/BillingPage";

export const metadata: Metadata = {
  title: "Billing",
  description:
    "Manage wallet balance, settle outstanding debt, top up via Razorpay, and inspect transactions.",
  robots: { index: false, follow: false },
};

export default function BillingRoute() {
  return <BillingPage />;
}
