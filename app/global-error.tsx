"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function RootGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void error;
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 font-sans text-zinc-50 antialiased">
        <main className="w-full max-w-md rounded-[20px] border border-zinc-800 bg-[#121216] p-7 text-center">
          <div className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-xl border border-red-500/30 bg-red-500/10 text-sm font-bold text-red-300">
            !
          </div>
          <div className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-500">
            Application Error
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em]">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            A root layout error occurred. Retry loading the application or
            return home.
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
              href="/"
              className="rounded-[10px] border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
            >
              Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
