import Link from "next/link";
import { Suspense } from "react";
import ErrorBox from "./ErrorBox";
import { AuthShell } from "@/components/auth/AuthShell";

export default function AuthErrorPage() {
  return (
    <AuthShell
      eyebrow="Authentication"
      title="We could not sign you in."
      description="Review the error details below and return to sign in or verify your email address."
    >
      <div className="mb-4">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
          Sign in failed
        </h2>
      </div>

      <Suspense
        fallback={
          <div className="mb-5 h-12 w-full animate-pulse rounded-[10px] bg-zinc-800/70" />
        }
      >
        <ErrorBox />
      </Suspense>

      <Link
        href="/auth/login"
        className="mt-3 block w-full rounded-[10px] border border-zinc-800 bg-zinc-900/70 px-4 py-2.5 text-center text-sm font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-900"
      >
        Return to sign in
      </Link>
    </AuthShell>
  );
}
