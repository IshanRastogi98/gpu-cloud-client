"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";

const ERROR_MESSAGES: Record<string, string> = {
  Configuration: "Server configuration error. Please try again later.",
  AccessDenied: "Access denied.",
  Verification: "The verification link has expired or already been used.",
  EMAIL_NOT_VERIFIED: "Please verify your email before signing in.",
  CredentialsSignin: "Invalid email or password.",
  Default: "An unexpected error occurred. Please try again.",
};

export default function ErrorBox() {
  const searchParams = useSearchParams();
  const code = searchParams.get("error") ?? "Default";
  const message = ERROR_MESSAGES[code] ?? ERROR_MESSAGES.Default;

  return (
    <div className="space-y-4">
      <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-[13px] text-amber-200">
        {message}
      </div>

      {code === "EMAIL_NOT_VERIFIED" && (
        <Link
          href="/auth/verify-email"
          className="block w-full rounded-[10px] bg-zinc-100 px-4 py-2.5 text-center text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
        >
          Verify email
        </Link>
      )}
    </div>
  );
}
