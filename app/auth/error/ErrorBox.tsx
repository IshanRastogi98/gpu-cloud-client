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
    <>
      <p className="text-sm text-white/50 mb-6">{message}</p>

      <div className="flex flex-col gap-3">
        {code === "EMAIL_NOT_VERIFIED" && (
          <Link
            href="/auth/verify-email"
            className="block bg-violet-600 hover:bg-violet-500 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all"
          >
            Verify email
          </Link>
        )}
      </div>
    </>
  );
}
