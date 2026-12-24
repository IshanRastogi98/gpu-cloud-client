import Link from "next/link";
import { BookOpen, Film, Box, ShieldCheck, HelpCircle, ArrowUpRight } from "lucide-react";

const DASHBOARD_GUIDES = [
  {
    title: "What Is a GPU Cloud?",
    description:
      "How interactive JupyterLab sessions, batch workers, container isolation, and prepaid INR billing work together.",
    href: "/guides/what-is-gpu-cloud",
    icon: BookOpen,
  },
  {
    title: "FFmpeg Video Encoding Guide",
    description:
      "4K landscape/portrait limits, 600s duration cap, presets, 50 MiB file caps, and automatic CPU-mode discount.",
    href: "/guides/ffmpeg-video-encoding",
    icon: Film,
  },
  {
    title: "Blender 3D Rendering Guide",
    description:
      "Sandboxed Cycles rendering with --disable-autoexec, frame range 1–10,000, sample caps, and packed .blend tips.",
    href: "/guides/blender-3d-rendering",
    icon: Box,
  },
  {
    title: "Security & Container Isolation",
    description:
      "Zero-database hosts, M2M JWT replay protection, read-only batch containers, and egress firewall rules.",
    href: "/security",
    icon: ShieldCheck,
  },
  {
    title: "Frequently Asked Questions",
    description:
      "Quick answers on 4-hour session caps, failed-boot billing protection, ephemeral disks, and file cleanup.",
    href: "/faq",
    icon: HelpCircle,
  },
] as const;

export default function WorkspaceGuidesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-400">
            Documentation &amp; Guides
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-50">
            Workspace Guides
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Reference limits, security architecture, and workload walkthroughs
            without leaving your workspace.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/instances"
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
          >
            Go to Instances
          </Link>
          <Link
            href="/jobs"
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            Submit a Job
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {DASHBOARD_GUIDES.map((guide) => {
          const Icon = guide.icon;
          return (
            <Link
              key={guide.href}
              href={guide.href}
              className="group rounded-2xl border border-zinc-800 bg-[#0d0d10] p-5 transition hover:border-zinc-600 hover:bg-[#121216]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200">
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowUpRight className="h-4 w-4 text-zinc-500 transition group-hover:text-zinc-200" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-zinc-50">
                {guide.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                {guide.description}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
