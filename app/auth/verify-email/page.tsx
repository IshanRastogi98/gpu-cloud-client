"use client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";
import { useCountdown } from "usehooks-ts";

function VerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const [count, { startCountdown, resetCountdown }] = useCountdown({
    countStart: process.env.NODE_ENV !== "production" ? 5 : 60,
    intervalMs: 1000,
  });
  useEffect(() => {
    if (count > 0) startCountdown();
  }, [startCountdown]);

  const handleResend = async () => {
    if (resending || count > 0) return;
    setResending(true);
    setError("");

    try {
      const res = await axios.post<ApiResponse>("/api/auth/verify/resend", {
        email,
      });

      if (res.data?.success) {
        toast.success(
          res.data?.message ?? "Verification code resent successfully!",
        );
        resetCountdown();
        startCountdown();
      } else {
        const errorMsg = res.data?.message ?? "Failed to resend code";
        toast.error(errorMsg);
      }
    } catch (err) {
      let errorMsg = "An unexpected error occurred";
      if (axios.isAxiosError(err)) {
        errorMsg = err.response?.data?.message ?? errorMsg;
      }
      toast.error(errorMsg);
    } finally {
      setResending(false);
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await axios.post<ApiResponse>("/api/auth/verify", {
        email,
        code,
      });

      if (res.data?.success) {
        setSuccess(true);
        toast.success("Email verified successfully!");
        setTimeout(() => router.push("/auth/login"), 2000);
      } else {
        const errorMsg = res.data?.message ?? "Invalid code";
        setError(errorMsg);
        toast.error(errorMsg);
      }
    } catch (err) {
      let errorMsg = "An unexpected error occurred";
      if (axios.isAxiosError(err)) {
        errorMsg = err.response?.data?.message ?? errorMsg;
      }
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 text-2xl font-bold text-white">
            <span className="text-violet-400">⬡</span> GPUCloud
          </div>
          <p className="mt-2 text-sm text-white/50">Verify your email</p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-xl">
          {success ? (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">✓</div>
              <p className="text-white font-medium">Email verified!</p>
              <p className="text-sm text-white/50 mt-1">
                Redirecting to sign in…
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-white/60 mb-6">
                We sent a 6-digit code to{" "}
                <span className="text-white font-medium">{email}</span>.
                {!process.env.NEXT_PUBLIC_PROD && (
                  <span className="text-violet-400">
                    {" "}
                    (Dev: check server console for code)
                  </span>
                )}
              </p>

              {error && (
                <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={code}
                  onChange={(e) =>
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-4 text-2xl text-center font-mono text-white tracking-[0.5em] placeholder:text-white/15 focus:outline-none focus:border-violet-500 transition-colors"
                />

                <button
                  type="submit"
                  disabled={loading || code.length < 6}
                  className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-40 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all"
                >
                  {loading ? "Verifying…" : "Verify email"}
                </button>
              </form>

              <div className="mt-6 flex flex-col gap-3">
                <div className="flex justify-center items-center gap-2 text-xs text-white/50">
                  <span>Didn't receive the code?</span>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending || count > 0}
                    className="text-violet-400 hover:text-violet-300 font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {resending
                      ? "Resending..."
                      : count > 0
                        ? `Resend in ${count}s`
                        : "Resend email"}
                  </button>
                </div>

                <p className="text-center text-xs text-white/30">
                  Wrong email?{" "}
                  <Link
                    href="/auth/register"
                    className="text-violet-400 hover:text-violet-300 font-medium"
                  >
                    Go back
                  </Link>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f] px-4">
          <div className="w-full max-w-md h-96 bg-white/5 border border-white/10 rounded-2xl animate-pulse"></div>
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
