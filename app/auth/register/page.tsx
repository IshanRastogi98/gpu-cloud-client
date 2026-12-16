"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import axios from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { AuthShell } from "@/components/auth/AuthShell";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update(k: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await axios.post<ApiResponse>("/api/auth/signup", form);
      if (res.data?.success) {
        toast.success("Registration successful!");
        router.push(
          `/auth/verify-email?email=${encodeURIComponent(form.email)}`,
        );
      } else {
        const errorMsg =
          res.data?.error ?? res.data?.message ?? "Registration failed";
        setError(errorMsg);
        toast.error(errorMsg);
      }
    } catch (err: unknown) {
      logger.info({ err }, "Error from signup api");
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
      eyebrow="Create Account"
      title="Set up your compute workspace."
      description="Create an account to launch GPU containers, run media or Blender jobs, and track your wallet usage."
    >
      <div className="mb-5">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
          Create account
        </h2>
        <p className="mt-1 text-[13px] text-zinc-400">
          We will send a 6-digit verification code to your email.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-[10px] border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {(["name", "email", "password"] as const).map((field) => (
          <div key={field} className="space-y-1.5">
            <label
              htmlFor={`register-${field}`}
              className="block text-xs font-medium text-zinc-400"
            >
              {field === "name"
                ? "Full name"
                : field === "email"
                  ? "Email address"
                  : "Password"}
            </label>
            <input
              id={`register-${field}`}
              type={
                field === "password"
                  ? "password"
                  : field === "email"
                    ? "email"
                    : "text"
              }
              required
              disabled={loading}
              value={form[field]}
              onChange={update(field)}
              placeholder={
                field === "email"
                  ? "you@example.com"
                  : field === "password"
                    ? "At least 8 characters"
                    : "Your name"
              }
              className="w-full rounded-[10px] border border-zinc-800 bg-[#0c0c0e] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        ))}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500">
        Already registered?{" "}
        <Link
          href="/auth/login"
          className="font-medium text-zinc-200 underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
