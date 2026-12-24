import Link from "next/link";
import type { ReactNode } from "react";
import { PublicNavbar } from "@/components/marketing/PublicNavbar";

interface PublicPageShellProps {
  children: ReactNode;
  maxWidth?: "default" | "docs";
}

const FOOTER_LINKS = [
  { href: "/workloads", label: "Workloads" },
  { href: "/pricing", label: "Pricing" },
  { href: "/guides/what-is-gpu-cloud", label: "Guides" },
  { href: "/security", label: "Security" },
  { href: "/faq", label: "FAQ" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

export function PublicPageShell({
  children,
  maxWidth = "default",
}: PublicPageShellProps) {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-50">
      <PublicNavbar />

      <main
        className={
          maxWidth === "docs"
            ? "mx-auto w-[min(1160px,calc(100%-28px))] py-12 md:w-[min(1160px,calc(100%-40px))] md:py-16"
            : "mx-auto w-[min(920px,calc(100%-28px))] py-14 md:w-[min(920px,calc(100%-40px))] md:py-20"
        }
      >
        {children}
      </main>

      <footer className="border-t border-white/10 py-10 text-xs text-zinc-400">
        <div className="mx-auto flex w-[min(1160px,calc(100%-28px))] flex-col justify-between gap-6 md:w-[min(1160px,calc(100%-40px))] md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {FOOTER_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <span>© 2026 GPUCloud</span>
        </div>
      </footer>
    </div>
  );
}
