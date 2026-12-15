import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#09090b] px-4 text-zinc-50">
      <div className="gpu-panel w-full max-w-md rounded-[20px] p-7 text-center">
        <div className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-xl bg-zinc-100 text-sm font-black text-zinc-950">
          G
        </div>
        <div className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-500">
          404 · Not Found
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          The page or workspace resource you requested does not exist.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/instances"
            className="rounded-[10px] bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
          >
            Go to Dashboard
          </Link>
          <Link
            href="/"
            className="rounded-[10px] border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}

