"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";
import { logger } from "@/lib/logger";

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
    } catch (err) {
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
    <div className="min-h-screen flex items-center justify-center bg-[#0a0a0f] px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 text-2xl font-bold text-white">
            <span className="text-violet-400">⬡</span> GPUCloud
          </div>
          <p className="mt-2 text-sm text-white/50">Create your account</p>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 backdrop-blur-xl">
          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(["name", "email", "password"] as const).map((field) => (
              <div key={field}>
                <label className="block text-xs font-medium text-white/50 mb-1.5 capitalize">
                  {field}
                </label>
                <input
                  type={
                    field === "password"
                      ? "password"
                      : field === "email"
                        ? "email"
                        : "text"
                  }
                  required
                  value={form[field]}
                  onChange={update(field)}
                  placeholder={
                    field === "email"
                      ? "you@example.com"
                      : field === "password"
                        ? "••••••••"
                        : "Your name"
                  }
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-violet-500 transition-colors"
                />
              </div>
            ))}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-50 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-all"
            >
              {loading ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-white/30">
            Already have an account?{" "}
            <Link
              href="/auth/login"
              className="text-violet-400 hover:text-violet-300"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
