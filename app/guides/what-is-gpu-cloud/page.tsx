import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { DocsLayout } from "@/components/marketing/DocsLayout";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "What Is a GPU Cloud? How On-Demand GPU Compute Works",
  description:
    "A practical guide to GPU cloud computing: how isolated JupyterLab instances and sandboxed FFmpeg/Blender batch jobs work, how lease fencing and cleanup operate, and how prepaid INR wallet billing works.",
  keywords: [
    "what is a GPU cloud",
    "on-demand GPU compute",
    "isolated JupyterLab",
    "batch video encoding",
    "cloud Blender rendering",
  ],
  alternates: { canonical: "/guides/what-is-gpu-cloud" },
  openGraph: {
    type: "article",
    title: "What Is a GPU Cloud? How On-Demand GPU Compute Works · GPUCloud",
    description:
      "Learn how on-demand GPU cloud platforms run interactive JupyterLab sessions and background FFmpeg/Blender batch jobs safely.",
    url: "/guides/what-is-gpu-cloud",
  },
  twitter: {
    card: "summary_large_image",
    title: "What Is a GPU Cloud? How On-Demand GPU Compute Works · GPUCloud",
    description:
      "How isolated JupyterLab sessions, batch rendering, and prepaid INR wallet billing work on GPUCloud.",
  },
};

const TOC = [
  { id: "how-it-works", label: "How it works" },
  { id: "interactive-vs-batch", label: "Sessions vs. batch jobs" },
  { id: "isolation", label: "Container isolation" },
  { id: "billing", label: "Prepaid wallet billing" },
  { id: "all-guides", label: "Related guides" },
];

export default function WhatIsGpuCloudPage() {
  return (
    <PublicPageShell maxWidth="docs">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: "What Is a GPU Cloud? How On-Demand GPU Compute Works",
          description:
            "A practical guide to GPU cloud computing, container isolation, batch rendering, and pay-as-you-go billing.",
          author: { "@type": "Organization", name: "GPUCloud" },
          publisher: { "@type": "Organization", name: "GPUCloud" },
          mainEntityOfPage: `${appUrl}/guides/what-is-gpu-cloud`,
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
              name: "What Is a GPU Cloud?",
              item: `${appUrl}/guides/what-is-gpu-cloud`,
            },
          ],
        }}
      />

      <DocsLayout currentPath="/guides/what-is-gpu-cloud" toc={TOC}>
        <article className="space-y-10">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
              Platform Guide
            </p>
            <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
              What is a GPU cloud?
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-400">
              A GPU cloud lets you rent remote graphics processing units on
              demand over the internet instead of buying and maintaining
              dedicated hardware. On GPUCloud, you launch isolated JupyterLab
              sessions or submit background batch jobs and pay only for active
              compute time from a prepaid INR wallet.
            </p>
          </div>

          <section id="how-it-works" className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold text-zinc-50">
              How on-demand GPU compute works
            </h2>
            <p>
              When you launch a workload on GPUCloud, the control plane verifies
              your account and wallet balance, selects an online compute host
              reporting live hardware via <code>nvidia-smi</code>, and starts an
              isolated Docker container scoped to your task.
            </p>
            <p>
              Compute hosts never hold database credentials. Every host action
              uses short-lived, action-scoped JWTs with replay protection and
              lease fencing.
            </p>
          </section>

          <section id="interactive-vs-batch" className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold text-zinc-50">
              Interactive sessions vs. background batch jobs
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="text-zinc-100">Interactive JupyterLab:</strong>{" "}
                A containerized notebook environment exposed over a private
                Cloudflare tunnel with a 2 GiB ephemeral workspace and a 4-hour
                (240-minute) session cap.
              </li>
              <li>
                <strong className="text-zinc-100">Background batch jobs:</strong>{" "}
                Upload an input file (up to 50 MiB), let a leased worker
                download it via a short-lived signed URL, execute in a
                network-free container, and download the output.
              </li>
            </ul>
          </section>

          <section id="isolation" className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold text-zinc-50">
              Why container isolation matters
            </h2>
            <p>
              Batch containers run with a read-only root filesystem, dropped
              Linux capabilities (<code>CapDrop: ALL</code>),{" "}
              <code>no-new-privileges</code>, strict <code>tmpfs</code> and{" "}
              <code>fsize</code> limits, and <code>NetworkMode: none</code>.
              Interactive containers run on an isolated Docker bridge with
              egress firewall rules blocking private RFC1918 networks and local
              host services. See the{" "}
              <Link href="/security" className="text-zinc-100 underline underline-offset-4">
                Security &amp; Isolation overview
              </Link>
              .
            </p>
          </section>

          <section id="billing" className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold text-zinc-50">
              Prepaid wallet billing &amp; cleanup
            </h2>
            <p>
              Top up your INR wallet via Razorpay (₹50–₹1,00,000). Queue wait
              time is never billed, failed boots bill 0 paise, and CPU-mode
              batch jobs receive an automatic discount. Input files are purged
              automatically once a job finishes, fails, or is cancelled. Review
              full limits on the{" "}
              <Link href="/pricing" className="text-zinc-100 underline underline-offset-4">
                Pricing &amp; Limits page
              </Link>
              .
            </p>
          </section>

          <section id="all-guides" className="scroll-mt-24 space-y-4">
            <h2 className="text-xl font-semibold text-zinc-50">
              Explore all GPUCloud guides
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              <Link
                href="/guides/ffmpeg-video-encoding"
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 transition hover:border-zinc-600"
              >
                <h3 className="text-base font-semibold text-zinc-50">
                  FFmpeg Video Encoding Guide →
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  4K landscape/portrait limits, 600s duration cap, presets, and
                  CPU-mode discount.
                </p>
              </Link>
              <Link
                href="/guides/blender-3d-rendering"
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 transition hover:border-zinc-600"
              >
                <h3 className="text-base font-semibold text-zinc-50">
                  Blender 3D Rendering Guide →
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Sandboxed Cycles rendering with --disable-autoexec, sample
                  caps, and packed assets.
                </p>
              </Link>
            </div>
          </section>
        </article>
      </DocsLayout>
    </PublicPageShell>
  );
}
