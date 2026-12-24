import type { Metadata } from "next";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing GPUCloud interactive JupyterLab sessions, batch jobs, 50 MiB storage quotas, 4-hour session limits, and prepaid INR wallet billing.",
  alternates: { canonical: "/terms" },
  openGraph: {
    title: "Terms of Service · GPUCloud",
    description:
      "Acceptable workloads, per-minute wallet metering, 4-hour session caps, and storage retention on GPUCloud.",
    url: "/terms",
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Service · GPUCloud",
    description:
      "Terms governing GPUCloud interactive sessions, batch jobs, quotas, and prepaid INR wallet billing.",
  },
};

export default function TermsPage() {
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
              name: "Terms of Service",
              item: `${appUrl}/terms`,
            },
          ],
        }}
      />

      <h1 className="text-3xl font-bold tracking-[-0.03em]">
        Terms of Service
      </h1>
      <p className="mt-2 text-sm text-zinc-400">
        Last updated: December 25, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            1. Acceptable Workloads &amp; Isolation
          </h2>
          <p>
            Compute resources may only be used for lawful workloads within
            supported container and batch job specifications (JupyterLab, FFmpeg
            video encoding, and Blender 3D rendering). Attempting to bypass
            container isolation, egress firewall rules, or storage quotas is
            prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            2. Session Caps, Metering &amp; Wallet Billing
          </h2>
          <p>
            Interactive JupyterLab sessions have a 240-minute (4-hour) cap,
            require at least 120 minutes of wallet balance to launch, and use an
            ephemeral 2 GiB workspace that is wiped upon stop. Active compute is
            metered per started minute (0 paise on failed boots). Consumed
            wallet credits are non-refundable, and any outstanding debt must be
            settled before launching new workloads.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            3. Storage Limits &amp; Automated Cleanup
          </h2>
          <p>
            Batch inputs and outputs are subject to published single-file
            limits (50 MiB default; 5 MiB workspace storage). Batch inputs are
            purged on completion, failure, or cancellation, and expired grants
            or orphaned files are swept by automated cleanup jobs.
          </p>
        </section>
      </div>
    </PublicPageShell>
  );
}
