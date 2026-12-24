import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "FAQ — Frequently Asked Questions",
  description:
    "Answers to common questions about GPUCloud workloads, pricing, 50 MiB file limits, automatic file cleanup, container isolation, and wallet billing.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "FAQ — Frequently Asked Questions · GPUCloud",
    description:
      "Common questions about GPUCloud sessions, batch video encoding, Blender rendering, billing, and security.",
    url: "/faq",
  },
};

const FAQS = [
  {
    q: "What workloads does GPUCloud support?",
    a: "GPUCloud supports interactive isolated JupyterLab sessions as well as background batch jobs for FFmpeg video encoding (up to 4K landscape or portrait) and Blender 3D rendering.",
  },
  {
    q: "How does billing work?",
    a: "You add funds to your prepaid wallet via Razorpay and pay only for active compute time. Time spent waiting in the queue is not billed, and CPU-mode batch jobs receive an automatic discount.",
  },
  {
    q: "What is the maximum file upload and result size?",
    a: "The default single-file limit is 50 MiB for both job inputs and job output results, aligned with Supabase Storage single-object limits.",
  },
  {
    q: "When are my uploaded input files deleted?",
    a: "Job input files are deleted automatically from storage once the job finishes, fails, or is cancelled. Expired unclaimed upload grants and stale temporary files are swept automatically by scheduled cleanup jobs.",
  },
  {
    q: "How are my workloads isolated from other users?",
    a: "Compute hosts have no direct database access. Batch containers run with read-only root filesystems, dropped Linux capabilities, strict tmpfs/fsize limits, and zero outbound network access.",
  },
] as const;

export default function FaqPage() {
  return (
    <PublicPageShell>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((item) => ({
            "@type": "Question",
            name: item.q,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.a,
            },
          })),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: appUrl },
            {
              "@type": "ListItem",
              position: 2,
              name: "FAQ",
              item: `${appUrl}/faq`,
            },
          ],
        }}
      />

      <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
        Support &amp; Answers
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
        Frequently asked questions.
      </h1>

      <div className="mt-10 divide-y divide-zinc-800 rounded-2xl border border-zinc-800 bg-zinc-950">
        {FAQS.map((item) => (
          <section key={item.q} className="p-6">
            <h2 className="text-base font-semibold text-zinc-50">{item.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              {item.a}
            </p>
          </section>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/auth/register"
          className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
        >
          Create account
        </Link>
        <Link
          href="/guides/what-is-gpu-cloud"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Read GPU cloud guide
        </Link>
      </div>
    </PublicPageShell>
  );
}
