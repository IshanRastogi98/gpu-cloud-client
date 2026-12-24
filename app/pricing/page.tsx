import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_MAX_INPUT_MB,
  DEFAULT_MAX_OUTPUT_MB,
} from "@/lib/job-catalog";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Pricing & Limits — Prepaid Wallet Billing",
  description:
    "Transparent pay-as-you-go GPUCloud pricing using a prepaid INR wallet via Razorpay. View compute billing rules, CPU-mode discounts, and 50 MiB file limits.",
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing & Limits — Prepaid Wallet Billing · GPUCloud",
    description:
      "Pay only for active compute time with a prepaid wallet, clear limits, and automatic cleanup.",
    url: "/pricing",
  },
};

export default function PricingPage() {
  const cpuDiscountPct = Number(process.env.CPU_JOB_DISCOUNT_PCT) || 35;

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
              name: "Pricing",
              item: `${appUrl}/pricing`,
            },
          ],
        }}
      />

      <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
        Pricing &amp; Limits
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
        Transparent prepaid wallet billing.
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400">
        Top up your workspace wallet via Razorpay and pay strictly for active
        compute time. No subscriptions, no surprise idle charges.
      </p>

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Interactive GPU Sessions
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Billed proportionally to active runtime while your JupyterLab
            container is running. Stopping the container closes out the session
            and stops billing immediately.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Batch Jobs &amp; CPU Discount
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Background workloads running in CPU-only mode receive an automatic{" "}
            <strong className="text-zinc-100">{cpuDiscountPct}% discount</strong>{" "}
            off the base compute rate. Queue waiting time is never billed.
          </p>
        </section>
      </div>

      <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
        <h2 className="text-lg font-semibold text-zinc-50">
          Storage &amp; Workload Limits
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 text-zinc-400">
              <tr>
                <th className="py-2 pr-4 font-medium">Resource</th>
                <th className="py-2 font-medium">Default Limit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900 text-zinc-300">
              <tr>
                <td className="py-3 pr-4">Single job input upload</td>
                <td className="py-3 font-mono">{DEFAULT_MAX_INPUT_MB} MiB</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Single job output result</td>
                <td className="py-3 font-mono">{DEFAULT_MAX_OUTPUT_MB} MiB</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Workspace general storage</td>
                <td className="py-3 font-mono">5 MiB</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Video duration (FFmpeg)</td>
                <td className="py-3 font-mono">Up to 600 s</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Video dimensions (landscape or portrait)</td>
                <td className="py-3 font-mono">Up to 4096×2160 / 2160×4096</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/auth/register"
          className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
        >
          Get started
        </Link>
        <Link
          href="/faq"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Read billing FAQ
        </Link>
      </div>
    </PublicPageShell>
  );
}
