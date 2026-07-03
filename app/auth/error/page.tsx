import Link from "next/link";
import ErrorBox from "./ErrorBox";
import { Suspense } from "react";

const ERROR_MESSAGES: Record<string, string> = {
  Configuration: "Server configuration error. Please try again later.",
  AccessDenied: "Access denied.",
  Verification: "The verification link has expired or already been used.",
  EMAIL_NOT_VERIFIED: "Please verify your email before signing in.",
  CredentialsSignin: "Invalid email or password.",
  Default: "An unexpected error occurred. Please try again.",
};

export default function AuthErrorPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f] px-4">
      <div className="w-full max-w-md text-center">
        <div className="inline-flex items-center gap-2 text-2xl font-bold text-white mb-8">
          <span className="text-violet-400">⬡</span> GPUCloud
        </div>

        <div className="bg-white/5 border border-red-500/20 rounded-2xl p-8 backdrop-blur-xl">
          <div className="text-4xl mb-4">⚠️</div>
          <h1 className="text-lg font-semibold text-white mb-2">
            Sign in failed
          </h1>
          <Suspense
            fallback={
              <div className="h-5 w-64 bg-white/10 animate-pulse rounded mb-6"></div>
            }
          >
            <ErrorBox />
          </Suspense>

          <Link
            href="/auth/login"
            className="block bg-white/8 hover:bg-white/12 border border-white/10 rounded-xl px-4 py-3 text-sm text-white transition-all"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
