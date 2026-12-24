import type { Metadata } from "next";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How GPUCloud collects, processes, isolates, and retains account, workload, and billing data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PublicPageShell>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: appUrl },
            {
              "@type": "ListItem",
              position: 2,
              name: "Privacy Policy",
              item: `${appUrl}/privacy`,
            },
          ],
        }}
      />

      <h1 className="text-3xl font-bold tracking-[-0.03em]">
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
    </PublicPageShell>
  );
}
