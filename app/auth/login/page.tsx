"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/AuthShell";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/instances";
  const urlError = searchParams.get("error");

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState(
    urlError === "EMAIL_NOT_VERIFIED"
      ? "Please verify your email before signing in."
      : urlError
        ? "Sign in failed. Please try again."
        : "",
  );
  const [activeAction, setActiveAction] = useState<
    null | "credentials" | "google" | "github"
  >(null);
  const busy = activeAction !== null;

  function update(k: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
  }

  async function handleOAuth(provider: "google" | "github") {
    if (busy) return;
    setActiveAction(provider);
    setError("");
    try {
      await signIn(provider, { callbackUrl });
    } catch {
      setActiveAction(null);
      const msg = "Could not start sign in. Please try again.";
      setError(msg);
      toast.error(msg);
    }
  }

  async function handleCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setActiveAction("credentials");
    setError("");

    const res = await signIn("credentials", {
      email: form.email,
      password: form.password,
      redirect: false,
      callbackUrl,
    });

    if (
      res?.code === "EMAIL_NOT_VERIFIED" ||
      res?.error === "EMAIL_NOT_VERIFIED"
    ) {
      setActiveAction(null);
      const msg = "Please verify your email. Check your inbox for the code.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (res?.error) {
      setActiveAction(null);
      const msg = "Invalid email or password.";
      setError(msg);
      toast.error(msg);
      return;
    }
    router.push(callbackUrl);
  }

  return (
    <AuthShell
      eyebrow="GPUCloud Access"
      title="Sign in to your workspace."
      description="Access your GPU sessions, background media and 3D jobs, workspace storage, and wallet billing."
    >
      <div className="mb-5">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em]">
          Sign in
        </h2>
        <p className="mt-1 text-[13px] text-zinc-400">
          Choose a sign-in method to continue.
        </p>
      </div>

      {/* OAuth buttons */}
      <div className="mb-5 space-y-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleOAuth("google")}
          className="flex w-full items-center justify-center gap-2.5 rounded-[10px] border border-zinc-800 bg-zinc-900/70 px-4 py-2.5 text-[13px] font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {activeAction === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          )}
          {activeAction === "google"
            ? "Connecting to Google…"
            : "Continue with Google"}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleOAuth("github")}
          className="flex w-full items-center justify-center gap-2.5 rounded-[10px] border border-zinc-800 bg-zinc-900/70 px-4 py-2.5 text-[13px] font-medium text-zinc-100 transition-colors hover:border-zinc-600 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {activeAction === "github" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <svg
              className="h-4 w-4 fill-zinc-100"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.17 6.839 9.49.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.464-1.11-1.464-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0 1 12 6.836c.85.004 1.705.115 2.504.337 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.167 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
            </svg>
          )}
          {activeAction === "github"
            ? "Connecting to GitHub…"
            : "Continue with GitHub"}
        </button>
      </div>

      <div className="relative mb-5">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-zinc-800" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-[#121216] px-3 text-[11px] uppercase tracking-[0.08em] text-zinc-500">
            or continue with email
          </span>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-[10px] border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleCredentials} className="space-y-4">
        {(["email", "password"] as const).map((field) => (
          <div key={field} className="space-y-1.5">
            <label
              htmlFor={`login-${field}`}
              className="block text-xs font-medium text-zinc-400 capitalize"
            >
              {field === "email" ? "Email address" : "Password"}
            </label>
            <input
              id={`login-${field}`}
              type={field}
              required
              disabled={busy}
              value={form[field]}
              onChange={update(field)}
              placeholder={
                field === "email" ? "you@example.com" : "Enter your password"
              }
              className="w-full rounded-[10px] border border-zinc-800 bg-[#0c0c0e] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        ))}

        <button
          type="submit"
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {activeAction === "credentials" && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          {activeAction === "credentials" ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500">
        New to GPUCloud?{" "}
        <Link
          href="/auth/register"
          className="font-medium text-zinc-200 underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#09090b] px-4">
          <div className="h-96 w-full max-w-md animate-pulse rounded-[20px] border border-zinc-800 bg-[#141418]" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
