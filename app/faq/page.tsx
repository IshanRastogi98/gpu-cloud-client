import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "FAQ — Frequently Asked Questions",
  description:
    "Answers to common questions about GPUCloud workloads, live host GPUs, Razorpay INR wallet billing, 4-hour session caps, 50 MiB file limits, automatic cleanup, and container isolation.",
  keywords: [
    "GPUCloud FAQ",
    "GPU rental billing",
    "50 MiB upload limit",
    "JupyterLab session limit",
  ],
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "FAQ — Frequently Asked Questions · GPUCloud",
    description:
      "Common questions about GPUCloud sessions, batch video encoding, Blender rendering, billing, and security.",
    url: "/faq",
  },
  twitter: {
    card: "summary_large_image",
    title: "FAQ — Frequently Asked Questions · GPUCloud",
    description:
      "Answers on GPUCloud workloads, Razorpay INR wallet, 4-hour session cap, 50 MiB limits, and container isolation.",
  },
};

const FAQS = [
  {
    q: "What workloads does GPUCloud support?",
    a: "GPUCloud supports interactive isolated JupyterLab sessions as well as background batch jobs for FFmpeg video encoding (up to 4K landscape or portrait, max 600s) and Blender 3D rendering (.blend to .png).",
  },
  {
    q: "How do I know which GPUs are available?",
    a: "Available GPUs are reported live from online compute hosts via nvidia-smi and shown directly in the Instances dashboard before you launch a session. Batch workers can run on GPU or CPU depending on the workload.",
  },
  {
    q: "How does prepaid INR wallet billing work?",
    a: "You top up your wallet in INR via Razorpay (₹50 to ₹1,00,000) and pay only for active compute time. Queue waiting time is never billed, and CPU-mode batch jobs receive an automatic discount (35% default).",
  },
  {
    q: "What happens if a container fails to boot or a host crashes?",
    a: "If an interactive container fails before reaching running state, 0 paise are billed. Crash reports from unhealthy hosts are also excluded from billing, and active batch jobs are requeued automatically during host drain or lease expiry.",
  },
  {
    q: "Are there session duration or balance minimums?",
    a: "Interactive JupyterLab sessions have a 240-minute (4-hour) maximum cap, and launching requires enough balance for at least 120 minutes of runtime (with a warning email when remaining balance drops below 2 hours).",
  },
  {
    q: "Is data inside a JupyterLab container persisted after stopping?",
    a: "No. Interactive containers use an ephemeral 2 GiB /home/jovyan/work volume that is removed when the session stops. Download or save important outputs before ending your session.",
  },
  {
    q: "What is the maximum file upload and result size?",
    a: "The default single-file limit is 50 MiB for both batch job inputs and job output results (aligned with Supabase Storage single-object limits), plus 5 MiB for general workspace storage.",
  },
  {
    q: "When are my uploaded input files deleted?",
    a: "Job input files are deleted automatically from storage once the job completes, fails, or is cancelled. Expired unclaimed upload grants and stale temporary files are swept automatically by scheduled cleanup crons.",
  },
  {
    q: "How are my workloads isolated from other users?",
    a: "Compute hosts have no direct database access. Batch containers run with read-only root filesystems, dropped Linux capabilities, strict tmpfs/fsize limits, and zero outbound network access. Interactive containers run behind a Docker bridge egress firewall.",
  },
  {
    q: "Can I use external textures or scripts in Blender jobs?",
    a: "Blender runs with --disable-autoexec and no network access. Pack all textures and libraries directly into your .blend file before uploading — external paths outside /input/ are rejected.",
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
