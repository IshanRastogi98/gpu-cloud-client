"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Error boundary hook without logging sensitive stacks to end users
    void error;
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-50">
      <div className="gpu-panel w-full max-w-md rounded-[20px] p-7 text-center">
        <div className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-xl border border-red-500/30 bg-red-500/10 text-sm font-bold text-red-300">
          !
        </div>
        <div className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-500">
          Workspace Error
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          An unexpected rendering error occurred. You can retry loading this
          view or return to the dashboard.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-[10px] bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
          >
            Try again
          </button>
          <Link
            href="/instances"
            className="rounded-[10px] border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}

