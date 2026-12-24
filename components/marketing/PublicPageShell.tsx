import Link from "next/link";
import type { ReactNode } from "react";

interface PublicPageShellProps {
  children: ReactNode;
}

const NAV_LINKS = [
  { href: "/workloads", label: "Workloads" },
  { href: "/pricing", label: "Pricing" },
  { href: "/guides/what-is-gpu-cloud", label: "Guide" },
  { href: "/security", label: "Security" },
  { href: "/faq", label: "FAQ" },
] as const;

export function PublicPageShell({ children }: PublicPageShellProps) {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-50">
      <header className="sticky top-2 z-20 mx-auto w-[min(1160px,calc(100%-28px))] rounded-[15px] border border-white/10 bg-[#111114]/80 backdrop-blur-lg md:w-[min(1160px,calc(100%-40px))]">
        <div className="flex h-14 items-center justify-between px-3.5 md:h-15">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-bold tracking-[-0.03em] text-zinc-50"
          >
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-zinc-50 text-sm font-black text-zinc-950">
              G
            </span>
            <span>GPUCloud</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm text-[#c4c4ca] md:flex"
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth/login"
              className="hidden items-center justify-center rounded-[10px] border border-zinc-800 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:-translate-y-0.5 hover:border-zinc-500 sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/auth/register"
              className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:-translate-y-0.5 hover:bg-zinc-200"
            >
              Get started
            </Link>
          </div>
        </div>

        <nav
          aria-label="Mobile primary navigation"
          className="flex items-center gap-4 overflow-x-auto border-t border-white/10 px-3.5 py-2 text-xs text-zinc-300 md:hidden"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap transition-colors hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-[min(920px,calc(100%-28px))] py-14 md:w-[min(920px,calc(100%-40px))] md:py-20">
        {children}
      </main>

      <footer className="border-t border-white/10 py-10 text-xs text-zinc-400">
        <div className="mx-auto flex w-[min(1160px,calc(100%-28px))] flex-col justify-between gap-6 md:w-[min(1160px,calc(100%-40px))] md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/privacy" className="transition-colors hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="transition-colors hover:text-white">
              Terms
            </Link>
          </div>
          <span>© 2026 GPUCloud</span>
        </div>
      </footer>
    </div>
  );
}
