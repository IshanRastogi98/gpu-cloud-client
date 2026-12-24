import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { DocsLayout } from "@/components/marketing/DocsLayout";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_MAX_INPUT_MB,
  DEFAULT_MAX_OUTPUT_MB,
  JOB_CATALOG,
  getCpuDiscountPct,
} from "@/lib/job-catalog";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Cloud FFmpeg Video Encoding Guide — Up to 4K Batch Jobs",
  description:
    "How to encode landscape or portrait video up to 4K with FFmpeg on GPUCloud. Covers supported formats, 600s duration limits, 50 MiB upload caps, presets, and automatic CPU-mode discounts.",
  keywords: [
    "cloud FFmpeg",
    "batch video encoding",
    "4K video transcoding",
    "FFmpeg GPUCloud",
  ],
  alternates: { canonical: "/guides/ffmpeg-video-encoding" },
  openGraph: {
    type: "article",
    title: "Cloud FFmpeg Video Encoding Guide · GPUCloud",
    description:
      "Submit isolated FFmpeg 7.1 batch video encoding jobs with clear limits, live stage tracking, and automatic input cleanup.",
    url: "/guides/ffmpeg-video-encoding",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cloud FFmpeg Video Encoding Guide · GPUCloud",
    description:
      "Up to 4K FFmpeg batch encoding with 50 MiB limits, live stage progress, and automatic input cleanup.",
  },
};

const TOC = [
  { id: "limits", label: "Inputs & limits" },
  { id: "pipeline", label: "Execution pipeline" },
  { id: "billing", label: "Billing & cleanup" },
  { id: "next-steps", label: "Next steps" },
];

export default function FfmpegVideoEncodingGuidePage() {
  const cpuDiscountPct = getCpuDiscountPct();
  const spec = JOB_CATALOG["video-encoding"];

  return (
    <PublicPageShell maxWidth="docs">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: "Cloud FFmpeg Video Encoding Guide — Up to 4K Batch Jobs",
          description:
            "Supported codecs, resolutions, 50 MiB limits, sandboxed FFmpeg execution, and CPU-mode pricing on GPUCloud.",
          author: { "@type": "Organization", name: "GPUCloud" },
          publisher: { "@type": "Organization", name: "GPUCloud" },
          mainEntityOfPage: `${appUrl}/guides/ffmpeg-video-encoding`,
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
              name: "Guides",
              item: `${appUrl}/guides/what-is-gpu-cloud`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "FFmpeg Video Encoding Guide",
              item: `${appUrl}/guides/ffmpeg-video-encoding`,
            },
          ],
        }}
      />

      <DocsLayout currentPath="/guides/ffmpeg-video-encoding" toc={TOC}>
        <article className="space-y-10">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
              Batch Encoding Guide
            </p>
            <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
              Cloud FFmpeg video encoding.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-400">
              Transcode clips in the background inside an isolated, network-free
              FFmpeg 7.1 container. Upload once, track every stage live, and
              download the finished MP4 when ready.
            </p>
          </div>

          <section
            id="limits"
            className="scroll-mt-24 rounded-2xl border border-zinc-800 bg-zinc-950 p-6"
          >
            <h2 className="text-lg font-semibold text-zinc-50">
              Supported Inputs &amp; Limits
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-zinc-900 text-zinc-300">
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">Input formats</td>
                    <td className="py-2.5 font-mono">
                      {spec.allowedExtensions.join(", ")}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">Output format</td>
                    <td className="py-2.5 font-mono">
                      {spec.outputExtension} ({spec.outputMime})
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">Max file size</td>
                    <td className="py-2.5 font-mono">
                      {DEFAULT_MAX_INPUT_MB} MiB input / {DEFAULT_MAX_OUTPUT_MB}{" "}
                      MiB output
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">Max dimensions</td>
                    <td className="py-2.5 font-mono">4096×2160 or 2160×4096</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">Max duration</td>
                    <td className="py-2.5 font-mono">
                      600 s ({spec.maxRuntimeMinutes} min runtime cap)
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">Options</td>
                    <td className="py-2.5 font-mono">
                      resolution: original|1080p|720p|480p · preset: fast|medium
                      · fps: original|30|60
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section
            id="pipeline"
            className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300"
          >
            <h2 className="text-xl font-semibold text-zinc-50">
              Execution pipeline &amp; sandboxing
            </h2>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Your browser requests a single-use presigned upload URL and
                uploads the source video directly to isolated storage.
              </li>
              <li>
                A host worker claims the job with a 5-minute renewable lease,
                downloads the input, and validates format, resolution, and
                duration via <code>ffprobe</code>.
              </li>
              <li>
                FFmpeg runs inside a read-only rootfs container with{" "}
                <code>NetworkMode: none</code>, <code>CapDrop: ALL</code>, 4
                vCPUs, and a 50 MiB output <code>tmpfs</code> cap.
              </li>
              <li>
                The encoded MP4 is verified for valid <code>ftyp</code> magic
                bytes and uploaded for download.
              </li>
            </ol>
          </section>

          <section
            id="billing"
            className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300"
          >
            <h2 className="text-xl font-semibold text-zinc-50">
              How billing &amp; cleanup work
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                The current FFmpeg runner executes in CPU-only mode (
                <code>mwader/static-ffmpeg</code> 7.1), which automatically
                receives a{" "}
                <strong className="text-zinc-100">
                  {cpuDiscountPct}% discount
                </strong>{" "}
                off the base compute rate.
              </li>
              <li>
                Queue wait time is never billed. Billing starts only when the
                worker enters active compute and stops as soon as the job
                finishes or is cancelled.
              </li>
              <li>
                Input videos are purged from storage automatically after
                completion, failure, or cancellation.
              </li>
            </ul>
          </section>

          <div id="next-steps" className="scroll-mt-24 flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              Submit an encoding job
            </Link>
            <Link
              href="/guides/blender-3d-rendering"
              className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
            >
              Read Blender rendering guide
            </Link>
          </div>
        </article>
      </DocsLayout>
    </PublicPageShell>
  );
}
