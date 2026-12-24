import type { Metadata } from "next";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing GPUCloud on-demand compute sessions, batch jobs, storage quotas, and wallet billing.",
  alternates: { canonical: "/terms" },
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
        Last updated: December 17, 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            1. Acceptable Workloads
          </h2>
          <p>
            Compute resources may only be used for lawful workloads within
            supported container and batch job specifications (FFmpeg video
            encoding and Blender 3D rendering). Attempting to bypass container
            isolation, network restrictions, or storage quotas is prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            2. Metering &amp; Wallet Billing
          </h2>
          <p>
            Interactive GPU sessions and batch compute jobs are metered per
            started minute at the applicable GPU or discounted CPU rate. Wallet
            credits are non-refundable once consumed, and outstanding debt must
            be settled before launching new compute sessions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            3. Storage Limits &amp; Retention
          </h2>
          <p>
            Input uploads, workspace files, and job results are subject to
            published per-account storage quotas. Unreferenced or expired
            temporary files are periodically purged by automated storage
            reclamation.
          </p>
        </section>
      </div>
    </PublicPageShell>
  );
}
