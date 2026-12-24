import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { DocsLayout } from "@/components/marketing/DocsLayout";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  DEFAULT_MAX_INPUT_MB,
  DEFAULT_MAX_OUTPUT_MB,
  JOB_CATALOG,
} from "@/lib/job-catalog";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Cloud Blender 3D Rendering Guide — Sandboxed Cycles Jobs",
  description:
    "How to render Blender .blend scenes in the background on GPUCloud with --disable-autoexec hardening, clamped resolution and samples, zero outbound network access, and 50 MiB file caps.",
  keywords: [
    "cloud Blender rendering",
    "Cycles batch render",
    "Blender .blend cloud",
    "sandboxed 3D rendering",
  ],
  alternates: { canonical: "/guides/blender-3d-rendering" },
  openGraph: {
    type: "article",
    title: "Cloud Blender 3D Rendering Guide · GPUCloud",
    description:
      "Upload a .blend file and render single PNG frames inside an isolated, read-only Blender 5.3.1 container.",
    url: "/guides/blender-3d-rendering",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cloud Blender 3D Rendering Guide · GPUCloud",
    description:
      "Sandboxed Blender 5.3.1 Cycles rendering with --disable-autoexec and 50 MiB limits.",
  },
};

const TOC = [
  { id: "limits", label: "Inputs & limits" },
  { id: "security", label: "Security & scene prep" },
  { id: "next-steps", label: "Next steps" },
];

export default function BlenderRenderingGuidePage() {
  const spec = JOB_CATALOG["3d-rendering"];

  return (
    <PublicPageShell maxWidth="docs">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: "Cloud Blender 3D Rendering Guide — Sandboxed Cycles Jobs",
          description:
            "Limits, security hardening, and step-by-step workflow for Blender batch rendering jobs on GPUCloud.",
          author: { "@type": "Organization", name: "GPUCloud" },
          publisher: { "@type": "Organization", name: "GPUCloud" },
          mainEntityOfPage: `${appUrl}/guides/blender-3d-rendering`,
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
              name: "Blender 3D Rendering Guide",
              item: `${appUrl}/guides/blender-3d-rendering`,
            },
          ],
        }}
      />

      <DocsLayout currentPath="/guides/blender-3d-rendering" toc={TOC}>
        <article className="space-y-10">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
              Batch Rendering Guide
            </p>
            <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
              Cloud Blender 3D rendering.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-400">
              Offload single-frame Cycles renders to an isolated Blender 5.3.1
              container with script execution disabled and zero outbound network
              access.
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
                    <td className="py-2.5 pr-4 text-zinc-400">Input format</td>
                    <td className="py-2.5 font-mono">
                      {spec.allowedExtensions.join(", ")} (pack textures inside
                      file)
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
                    <td className="py-2.5 pr-4 text-zinc-400">Frame range</td>
                    <td className="py-2.5 font-mono">1 to 10,000</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-zinc-400">
                      Render guard caps
                    </td>
                    <td className="py-2.5 font-mono">
                      Up to 1920×1080 (100%) · Cycles samples ≤ 128 ·{" "}
                      {spec.maxRuntimeMinutes} min cap
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section
            id="security"
            className="scroll-mt-24 space-y-3 text-sm leading-relaxed text-zinc-300"
          >
            <h2 className="text-xl font-semibold text-zinc-50">
              Security &amp; scene preparation
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Every render launches with <code>--disable-autoexec</code>{" "}
                inside a read-only rootfs container with dropped Linux
                capabilities (<code>CapDrop: ALL</code>) and no network
                interface (<code>NetworkMode: none</code>).
              </li>
              <li>
                Pack external textures and libraries directly into your{" "}
                <code>.blend</code> file before uploading — paths pointing
                outside <code>/input/</code> are rejected automatically.
              </li>
              <li>
                When GPU mode is available on the host, Cycles uses CUDA;
                otherwise it runs on CPU with the automatic CPU-mode discount.
              </li>
              <li>
                Uploaded scene files are deleted automatically once rendering
                completes, fails, or is cancelled.
              </li>
            </ul>
          </section>

          <div id="next-steps" className="scroll-mt-24 flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              Submit a render job
            </Link>
            <Link
              href="/guides/ffmpeg-video-encoding"
              className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
            >
              Read FFmpeg encoding guide
            </Link>
          </div>
        </article>
      </DocsLayout>
    </PublicPageShell>
  );
}
