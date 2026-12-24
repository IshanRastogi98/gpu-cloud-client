import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_MAX_INPUT_MB,
  DEFAULT_MAX_OUTPUT_MB,
  getCpuDiscountPct,
} from "@/lib/job-catalog";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Workloads — JupyterLab, Video Encoding & 3D Rendering",
  description:
    "Explore supported GPUCloud workloads: interactive isolated JupyterLab sessions (up to 4h, 2 GiB ephemeral disk), background FFmpeg video encoding (up to 4K), and Blender 3D rendering.",
  keywords: [
    "JupyterLab GPU session",
    "FFmpeg batch encoding",
    "Blender 3D rendering",
    "GPUCloud workloads",
  ],
  alternates: { canonical: "/workloads" },
  openGraph: {
    title: "Workloads — JupyterLab, Video Encoding & 3D Rendering · GPUCloud",
    description:
      "Run isolated JupyterLab notebooks, FFmpeg video transcoding, and Blender rendering jobs on GPUCloud.",
    url: "/workloads",
  },
  twitter: {
    card: "summary_large_image",
    title: "Workloads — JupyterLab, Video Encoding & 3D Rendering · GPUCloud",
    description:
      "Interactive JupyterLab instances plus sandboxed FFmpeg and Blender batch jobs.",
  },
};

export default function WorkloadsPage() {
  const cpuDiscountPct = getCpuDiscountPct();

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
              name: "Workloads",
              item: `${appUrl}/workloads`,
            },
          ],
        }}
      />

      <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
        Supported Workloads
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
        Interactive sessions &amp; background batch jobs.
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400">
        GPUCloud focuses on three predictable, containerized compute workflows
        with clear limits, live stage tracking, and automatic input cleanup.
      </p>

      <div className="mt-12 grid gap-4 md:grid-cols-3">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Interactive JupyterLab
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Launch an isolated Jupyter notebook container on an available online
            host, work through a private Cloudflare tunnel with a 2 GiB
            ephemeral <code>/home/jovyan/work</code> workspace (4-hour session
            cap), and stop anytime to end billing.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Video Encoding (FFmpeg)
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Submit <code>.mp4</code>, <code>.mov</code>, <code>.mkv</code>, or{" "}
            <code>.avi</code> clips up to 4K (4096×2160 or 2160×4096) and 600s
            in length ({DEFAULT_MAX_INPUT_MB} MiB input / {DEFAULT_MAX_OUTPUT_MB}{" "}
            MiB output). Runs in CPU mode with an automatic {cpuDiscountPct}%
            discount.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            3D Rendering (Blender)
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Upload a packed <code>.blend</code> scene (frame 1–10,000, up to
            1920×1080, ≤ 128 Cycles samples) to render a PNG with{" "}
            <code>--disable-autoexec</code> hardening and no outbound network
            access.
          </p>
        </section>
      </div>

      <section className="mt-12 rounded-2xl border border-white/10 bg-white/3 p-6">
        <h2 className="text-xl font-semibold text-zinc-50">
          Batch Job Pipeline Stages
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Every background job moves through the same audited lifecycle:
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-zinc-300">
          <li>Queued until an eligible host claims the job with a 5-minute renewable lease token.</li>
          <li>Input downloaded through a short-lived signed URL into isolated storage.</li>
          <li>Media validated (format, dimensions, and duration checks).</li>
          <li>Executed inside a network-isolated, read-only rootfs Docker container.</li>
          <li>Result uploaded via signed URL; input file purged automatically on completion, failure, or cancellation.</li>
        </ol>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/pricing"
          className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
        >
          View pricing &amp; limits
        </Link>
        <Link
          href="/guides/ffmpeg-video-encoding"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          FFmpeg encoding guide
        </Link>
        <Link
          href="/guides/blender-3d-rendering"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Blender rendering guide
        </Link>
        <Link
          href="/auth/register"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Create free account
        </Link>
      </div>
    </PublicPageShell>
  );
}
