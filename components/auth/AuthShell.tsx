import Link from "next/link";

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-50 flex flex-col">
      <header className="mx-auto flex h-[70px] w-[min(1080px,calc(100%-32px))] items-center justify-between md:w-[min(1080px,calc(100%-40px))]">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-bold tracking-[-0.03em] text-zinc-50"
        >
          <span className="grid h-[30px] w-[30px] place-items-center rounded-[9px] bg-zinc-50 text-sm font-black text-zinc-950">
            G
          </span>
          <span>GPUCloud</span>
        </Link>
        <Link
          href="/"
          className="rounded-[9px] border border-zinc-800 px-3 py-1.5 text-[13px] text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-100"
        >
          ← Back to GPUCloud
        </Link>
      </header>

      <main className="mx-auto grid w-[min(1080px,calc(100%-32px))] flex-1 grid-cols-1 items-center gap-7 py-6 md:w-[min(1080px,calc(100%-40px))] md:grid-cols-[1.05fr_0.95fr] md:gap-12 md:py-9">
        <div className="space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-zinc-400">
            {eyebrow}
          </div>
          <h1 className="text-[clamp(28px,4vw,42px)] font-bold leading-[1.08] tracking-[-0.05em]">
            {title}
          </h1>
          <p className="max-w-[440px] text-[15px] leading-relaxed text-zinc-400">
            {description}
          </p>

          <div className="hidden flex-wrap gap-2 pt-2 md:flex">
            <span className="rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-xs text-zinc-400">
              Isolated GPU containers
            </span>
            <span className="rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-xs text-zinc-400">
              Per-minute wallet billing
            </span>
            <span className="rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1 text-xs text-zinc-400">
              Signed storage access
            </span>
          </div>
        </div>

        <div className="gpu-auth-card rounded-[20px] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.45)] md:p-7">
          {children}
        </div>
      </main>
    </div>
  );
}

