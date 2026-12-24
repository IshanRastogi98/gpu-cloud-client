import Link from "next/link";
import type { ReactNode } from "react";

interface TocItem {
  id: string;
  label: string;
}

interface DocsLayoutProps {
  currentPath: string;
  toc: TocItem[];
  children: ReactNode;
}

const GUIDE_SIDEBAR_LINKS = [
  { href: "/guides/what-is-gpu-cloud", label: "What Is a GPU Cloud?" },
  { href: "/guides/ffmpeg-video-encoding", label: "FFmpeg Video Encoding" },
  { href: "/guides/blender-3d-rendering", label: "Blender 3D Rendering" },
] as const;

const PLATFORM_SIDEBAR_LINKS = [
  { href: "/workloads", label: "Supported Workloads" },
  { href: "/pricing", label: "Pricing & Limits" },
  { href: "/security", label: "Security & Isolation" },
  { href: "/faq", label: "FAQ" },
] as const;

export function DocsLayout({ currentPath, toc, children }: DocsLayoutProps) {
  return (
    <div className="space-y-8">
      {/* Mobile compact guide switcher + section jump */}
      <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 lg:hidden">
        <div className="flex flex-wrap gap-1.5">
          {GUIDE_SIDEBAR_LINKS.map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-white text-zinc-950"
                    : "border border-zinc-800 text-zinc-300 hover:border-zinc-600"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        {toc.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-zinc-800/80 pt-2.5 text-[11px] text-zinc-400">
            <span className="font-mono uppercase tracking-wider text-zinc-500">
              Jump:
            </span>
            {toc.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="transition-colors hover:text-zinc-100"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </div>

      {/* 3-column desktop docs layout */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[210px_minmax(0,1fr)_190px]">
        {/* Left: Guides & platform sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            <div>
              <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                Guides
              </p>
              <ul className="space-y-1 text-sm">
                {GUIDE_SIDEBAR_LINKS.map((item) => {
                  const active = currentPath === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`block rounded-lg px-2.5 py-1.5 transition-colors ${
                          active
                            ? "bg-white/10 font-medium text-white"
                            : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                Platform
              </p>
              <ul className="space-y-1 text-sm">
                {PLATFORM_SIDEBAR_LINKS.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="block rounded-lg px-2.5 py-1.5 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* Center: Article body */}
        <div className="min-w-0">{children}</div>

        {/* Right: On this page TOC */}
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <p className="mb-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
              On this page
            </p>
            <ul className="space-y-2 border-l border-zinc-800 pl-3 text-xs">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="block text-zinc-400 transition-colors hover:text-zinc-100"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
