import type { Metadata } from "next";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How GPUCloud collects, processes, isolates, and retains account, workload, signed storage, and Razorpay billing data.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    title: "Privacy Policy · GPUCloud",
    description:
      "Data handling, signed storage URLs, automatic input purge, and Razorpay billing records on GPUCloud.",
    url: "/privacy",
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy · GPUCloud",
    description:
      "How GPUCloud isolates workloads, purges batch inputs, and handles account and billing data.",
  },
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
        Last updated: December 25, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            1. Account &amp; Authentication Data
          </h2>
          <p>
            GPUCloud stores your name, normalized email address, authentication
            provider (Credentials, Google, or GitHub), and bcrypt-hashed
            passwords solely to authenticate your workspace, enforce session
            revocation, and deliver verification or session-alert emails.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            2. Workload Files, Signed URLs &amp; Ephemeral Isolation
          </h2>
          <p>
            Uploaded batch inputs and outputs are stored in tenant-scoped paths
            and accessed via short-lived signed URLs (3600s for user downloads).
            Input files are purged automatically once a job completes, fails, or
            is cancelled. Interactive JupyterLab sessions use an ephemeral 2 GiB
            volume deleted on closeout, and compute hosts have zero database
            access.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            3. Payments, Logs &amp; Retention
          </h2>
          <p>
            Wallet top-ups are processed via Razorpay. GPUCloud retains Razorpay
            order/payment identifiers, wallet ledger entries, and invoices for
            reconciliation; card or UPI credentials are never stored. Application
            logs redact authorization headers, passwords, and tokens.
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
