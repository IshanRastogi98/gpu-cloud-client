import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How GPUCloud collects, processes, isolates, and retains account, workload, and billing data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-16 text-zinc-100">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
      >
        ← Back to GPUCloud
      </Link>

      <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em]">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-zinc-400">
        Last updated: December 17, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            1. Account &amp; Authentication Data
          </h2>
          <p>
            GPUCloud stores your name, normalized email address, authentication
            provider, and hashed credentials (when using email signup) solely to
            authenticate your workspace and issue verification/session emails.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            2. Workload Files &amp; Ephemeral Isolation
          </h2>
          <p>
            Uploaded batch inputs are stored in tenant-scoped storage paths and
            purged automatically once a job completes, fails, or is cancelled.
            Compute hosts execute jobs inside isolated containers without direct
            access to your account database or unrelated tenant data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            3. Payments &amp; Billing Records
          </h2>
          <p>
            Wallet top-ups are processed via Razorpay. GPUCloud stores Razorpay
            order/payment identifiers, wallet ledger entries, and usage invoices
            for billing reconciliation and audit integrity; card/UPI credentials
            are never stored by GPUCloud.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            4. Contact
          </h2>
          <p>
            For data deletion or privacy questions, contact the workspace
            administrator via your registered account email.
          </p>
        </section>
      </div>
    </main>
  );
}
