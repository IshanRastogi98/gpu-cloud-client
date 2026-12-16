"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";
import { useCountdown } from "usehooks-ts";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { AuthShell } from "@/components/auth/AuthShell";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp";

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
  }, [count, startCountdown]);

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
    } catch (err: unknown) {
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
    } catch (err: unknown) {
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
    <AuthShell
      eyebrow="Email Verification"
      title="Verify your email address."
      description="Enter the 6-digit verification code sent to your inbox to activate workspace access."
    >
      <div className="mb-5">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
          Enter verification code
        </h2>
        <p className="mt-1 text-[13px] text-zinc-400">
          Sent to{" "}
          <span className="font-medium text-zinc-100">
            {email || "your email"}
          </span>
          .
        </p>
      </div>

      {success ? (
        <div className="rounded-[12px] border border-[#65e6a4]/30 bg-[#65e6a4]/10 p-5 text-center">
          <div className="text-2xl font-bold text-[#65e6a4]">✓</div>
          <p className="mt-2 font-medium text-zinc-100">Email verified!</p>
          <p className="mt-1 text-xs text-zinc-400">Redirecting to sign in…</p>
        </div>
      ) : (
        <>
          {error && (
            <div className="mb-4 rounded-[10px] border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <InputOTP
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              value={code}
              onChange={setCode}
              disabled={loading}
              aria-label="6-digit verification code"
            >
              <InputOTPGroup>
                <InputOTPSlot index={0} aria-invalid={Boolean(error)} />
                <InputOTPSlot index={1} aria-invalid={Boolean(error)} />
                <InputOTPSlot index={2} aria-invalid={Boolean(error)} />
              </InputOTPGroup>
              <InputOTPSeparator />
              <InputOTPGroup>
                <InputOTPSlot index={3} aria-invalid={Boolean(error)} />
                <InputOTPSlot index={4} aria-invalid={Boolean(error)} />
                <InputOTPSlot index={5} aria-invalid={Boolean(error)} />
              </InputOTPGroup>
            </InputOTP>

            <button
              type="submit"
              disabled={loading || code.length < 6}
              className="w-full rounded-[10px] bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? "Verifying…" : "Verify email"}
            </button>
          </form>

          <div className="mt-5 space-y-2.5 text-center text-xs text-zinc-500">
            <div className="flex items-center justify-center gap-2">
              <span>Code expires in 15 minutes.</span>
              <button
                type="button"
                onClick={handleResend}
                disabled={resending || count > 0}
                className="font-medium text-zinc-200 underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-45"
              >
                {resending
                  ? "Resending…"
                  : count > 0
                    ? `Resend in ${count}s`
                    : "Resend code"}
              </button>
            </div>

            <p>
              Wrong email?{" "}
              <Link
                href="/auth/register"
                className="font-medium text-zinc-200 underline-offset-4 hover:underline"
              >
                Go back
              </Link>
            </p>
          </div>
        </>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#09090b] px-4">
          <div className="h-96 w-full max-w-md animate-pulse rounded-[20px] border border-zinc-800 bg-[#141418]" />
        </div>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}
