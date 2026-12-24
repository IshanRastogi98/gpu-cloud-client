import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "What Is a GPU Cloud? How On-Demand GPU Compute Works",
  description:
    "A practical guide to GPU cloud computing: how isolated GPU instances and batch rendering jobs work, when to use on-demand GPUs vs local hardware, and how pay-as-you-go billing works.",
  alternates: { canonical: "/guides/what-is-gpu-cloud" },
  openGraph: {
    type: "article",
    title: "What Is a GPU Cloud? How On-Demand GPU Compute Works · GPUCloud",
    description:
      "Learn how on-demand GPU cloud platforms run interactive JupyterLab sessions and background FFmpeg/Blender batch jobs safely.",
    url: "/guides/what-is-gpu-cloud",
  },
};

export default function WhatIsGpuCloudPage() {
  return (
    <PublicPageShell>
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

      <article className="space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
            Guide
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
            What is a GPU cloud?
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-400">
            A GPU cloud lets you rent remote graphics processing units on
            demand over the internet instead of buying and maintaining dedicated
            hardware. You pay only while your notebook session or batch job
            runs.
          </p>
        </div>

        <section className="space-y-3 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-xl font-semibold text-zinc-50">
            How on-demand GPU compute works
          </h2>
          <p>
            When you launch a workload on a GPU cloud platform, a control plane
            verifies your account and wallet balance, assigns an available
            compute host, and starts an isolated container tailored to your task:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-zinc-100">Interactive sessions:</strong>{" "}
              A containerized JupyterLab environment exposed over a private
              tunnel so you can run experiments interactively in the browser.
            </li>
            <li>
              <strong className="text-zinc-100">Background batch jobs:</strong>{" "}
              You upload an input file (such as an MP4 video or Blender scene),
              the host pulls it using a short-lived signed URL, processes it in
              a network-isolated container, and uploads the finished result.
            </li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-xl font-semibold text-zinc-50">
            Common GPU cloud use cases
          </h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>Data science and machine learning notebooks in JupyterLab.</li>
            <li>Video transcoding and resolution conversion with FFmpeg.</li>
            <li>3D scene rendering with Blender.</li>
            <li>Offloading heavy batch jobs from a laptop without overheating local hardware.</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm leading-relaxed text-zinc-300">
          <h2 className="text-xl font-semibold text-zinc-50">
            Why container isolation matters
          </h2>
          <p>
            On shared or distributed GPU platforms, tenant isolation is
            essential. GPUCloud runs batch jobs with a read-only root
            filesystem, dropped Linux capabilities, no outbound network access,
            and short-lived signed storage URLs so compute hosts never receive
            database credentials or access to other users&apos; files.
          </p>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/3 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Ready to try GPUCloud?
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Explore supported workloads, review transparent prepaid pricing, or
            create an account to get started.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/workloads"
              className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              Explore workloads
            </Link>
            <Link
              href="/security"
              className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
            >
              Read security overview
            </Link>
          </div>
        </section>
      </article>
    </PublicPageShell>
  );
}
