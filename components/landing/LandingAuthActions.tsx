"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

export function LandingAuthActions() {
  const { status } = useSession();

  if (status === "authenticated") {
    return (
      <div className="flex items-center gap-2.5">
        <Link
          href="/instances"
          className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-4 py-2 text-sm font-semibold text-zinc-950 shadow-[0_8px_28px_rgba(255,255,255,0.07)] transition hover:-translate-y-0.5 hover:bg-zinc-200"
        >
          Open dashboard&nbsp; ↗
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/auth/login"
        className="hidden items-center justify-center rounded-[10px] border border-zinc-800 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:-translate-y-0.5 hover:border-zinc-500 sm:inline-flex"
      >
        Sign in
      </Link>
      <Link
        href="/auth/register"
        className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-4 py-2 text-sm font-semibold text-zinc-950 shadow-[0_8px_28px_rgba(255,255,255,0.07)] transition hover:-translate-y-0.5 hover:bg-zinc-200"
      >
        Get started&nbsp; ↗
      </Link>
    </div>
  );
}
