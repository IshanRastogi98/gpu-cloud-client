import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/marketing/PublicPageShell";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export const metadata: Metadata = {
  title: "Security & Container Isolation",
  description:
    "How GPUCloud protects workloads and accounts using zero-database host authentication, HS256 M2M JWTs with nonce replay protection, isolated Docker containers, egress firewall rules, and short-lived signed storage URLs.",
  keywords: [
    "GPUCloud security",
    "Docker container isolation",
    "zero-trust compute host",
    "egress firewall",
    "signed storage URLs",
  ],
  alternates: { canonical: "/security" },
  openGraph: {
    title: "Security & Container Isolation · GPUCloud",
    description:
      "Container sandboxing, signed storage access, short-lived M2M JWTs, and automatic input cleanup.",
    url: "/security",
  },
  twitter: {
    card: "summary_large_image",
    title: "Security & Container Isolation · GPUCloud",
    description:
      "Zero-DB compute hosts, read-only batch sandboxes, egress firewalls, and fail-closed rate limiting.",
  },
};

export default function SecurityPage() {
  return (
    <PublicPageShell>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: appUrl },
            {
              "@type": "ListItem",
              position: 2,
              name: "Security",
              item: `${appUrl}/security`,
            },
          ],
        }}
      />

      <p className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
        Security Architecture
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-[-0.04em] md:text-5xl">
        Isolated by default.
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400">
        Every control-plane route, storage request, and compute host container
        is designed around least-privilege access, strict sandboxing, and clean
        teardown.
      </p>

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Zero Database Access on Hosts
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Compute hosts never hold database credentials. Host-to-control-plane
            requests use short-lived, action-scoped <code>HS256</code> JWTs with{" "}
            <code>jti</code> nonce replay protection and secret rotation.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Sandboxed Batch Containers
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Batch jobs run with <code>CapDrop: ALL</code>, read-only root
            filesystems, <code>no-new-privileges</code>, strict{" "}
            <code>tmpfs</code> and <code>fsize</code> limits, and{" "}
            <code>NetworkMode: none</code>.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Tenant-Scoped Signed Storage
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Inputs and outputs are accessed exclusively via short-lived signed
            URLs scoped to the owning job lease. Input files are purged once a
            job completes, fails, or is cancelled.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Interactive Network Egress Firewall
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Interactive containers run on a dedicated Docker bridge with{" "}
            <code>enable_icc=false</code> and <code>DOCKER-USER</code> firewall
            rules blocking private RFC1918 networks and local host services,
            verified at boot with a canary egress check.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Fail-Closed Auth &amp; Webhook Limits
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Signup, OTP verification, OTP resend, and invalid Razorpay webhook
            probes are protected by Upstash Redis rate limiting in{" "}
            <code>failClosed</code> mode, plus timing-safe HMAC verification.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-lg font-semibold text-zinc-50">
            Strict HTTP Security Headers
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            All web responses enforce Content-Security-Policy,{" "}
            <code>X-Frame-Options: DENY</code>,{" "}
            <code>X-Content-Type-Options: nosniff</code>, and HSTS in
            production.
          </p>
        </section>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/privacy"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Privacy Policy
        </Link>
        <Link
          href="/terms"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Terms of Service
        </Link>
        <Link
          href="/guides/what-is-gpu-cloud"
          className="inline-flex items-center justify-center rounded-[10px] border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          Read GPU cloud guide
        </Link>
      </div>
    </PublicPageShell>
  );
}
