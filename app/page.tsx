import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import {
  JobLifecycleRail,
  NewsletterForm,
} from "@/components/landing/LandingInteractive";
import { JsonLd } from "@/components/seo/JsonLd";

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

export default async function HomePage() {
  const session = await auth();
  if (session?.user) {
    redirect("/instances");
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-50">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "GPUCloud",
              url: appUrl,
              logo: `${appUrl}/icon`,
              description:
                "On-demand GPU sessions, isolated JupyterLab environments, and sandboxed batch video encoding and 3D rendering.",
            },
            {
              "@type": "WebSite",
              name: "GPUCloud",
              url: appUrl,
              description:
                "Launch isolated GPU JupyterLab sessions, run background FFmpeg video encoding and Blender 3D rendering jobs, and pay transparently from a prepaid wallet.",
            },
            {
              "@type": "SoftwareApplication",
              name: "GPUCloud",
              applicationCategory: "DeveloperApplication",
              operatingSystem: "Web",
              url: appUrl,
              offers: {
                "@type": "Offer",
                priceCurrency: "INR",
                description: "Prepaid pay-as-you-go wallet billing",
              },
            },
          ],
        }}
      />
      {/* Sticky top nav */}
      <header className="sticky top-2 z-20 mx-auto flex h-14 w-[min(1160px,calc(100%-28px))] items-center justify-between rounded-[15px] border border-white/10 bg-[#111114]/75 px-3.5 backdrop-blur-lg md:h-15 md:w-[min(1160px,calc(100%-40px))]">
        <Link
          href="#top"
          className="flex items-center gap-2.5 font-bold tracking-[-0.03em] text-zinc-50"
        >
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-zinc-50 text-sm font-black text-zinc-950">
            G
          </span>
          <span>GPUCloud</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-6 text-sm text-[#c4c4ca] md:flex"
        >
          <Link href="/workloads" className="transition-colors hover:text-white">
            Workloads
          </Link>
          <Link href="/pricing" className="transition-colors hover:text-white">
            Pricing
          </Link>
          <Link
            href="/guides/what-is-gpu-cloud"
            className="transition-colors hover:text-white"
          >
            Guide
          </Link>
          <Link href="/security" className="transition-colors hover:text-white">
            Security
          </Link>
          <Link href="/faq" className="transition-colors hover:text-white">
            FAQ
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/auth/login"
            className="hidden items-center justify-center rounded-[10px] border border-zinc-800 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:-translate-y-0.5 hover:border-zinc-500 sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/auth/register"
            className="inline-flex items-center justify-center rounded-[10px] border border-white bg-white px-4 py-2 text-sm font-semibold text-zinc-950 shadow-[0_8px_28px_rgba(255,255,255,0.07)] transition hover:-translate-y-0.5 hover:bg-zinc-200"
          >
            Get started&nbsp; ↗
          </Link>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        <section className="mx-auto grid w-[min(1160px,calc(100%-28px))] grid-cols-1 items-center gap-10 py-16 md:w-[min(1160px,calc(100%-40px))] md:grid-cols-[1.08fr_0.92fr] md:gap-15 md:py-24">
          <div>
            <div className="flex items-center gap-2.5 text-xs uppercase tracking-[0.16em] text-zinc-300">
              <span className="animate-gpu-pulse h-1.75 w-1.75 rounded-full bg-zinc-50 shadow-[0_0_15px_#fff]" />
              Isolated GPU &amp; batch compute
            </div>

            <h1 className="my-5.5 text-[46px] font-bold leading-[1.02] tracking-[-0.065em] md:text-[clamp(44px,6.4vw,76px)]">
              On-demand GPU compute.{" "}
              <br />
              On your terms.
            </h1>

            <p className="max-w-140 text-base leading-relaxed text-zinc-400 md:text-lg">
              Rent an on-demand GPU cloud session in JupyterLab, or run batch
              video encoding with FFmpeg and 3D rendering with Blender. Follow
              every stage live and pay transparently from a prepaid INR wallet.
            </p>

            <div className="mt-7.5 flex flex-wrap gap-3">
              <Link
                href="/auth/register"
                className="inline-flex flex-1 items-center justify-center rounded-[10px] border border-white bg-white px-4.5 py-2.5 text-sm font-semibold text-zinc-950 shadow-[0_8px_28px_rgba(255,255,255,0.07)] transition hover:-translate-y-0.5 hover:bg-zinc-200 sm:flex-none"
              >
                Explore the dashboard&nbsp; →
              </Link>
              <a
                href="#how"
                className="inline-flex flex-1 items-center justify-center rounded-[10px] border border-zinc-800 px-4.5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:-translate-y-0.5 hover:border-zinc-500 sm:flex-none"
              >
                See how it works
              </a>
            </div>

            <div className="mt-8.5 text-[13px] text-zinc-500">
              Transparent usage · Clear controls · Built for focused work
            </div>
          </div>

          <div className="relative px-1.5 pt-2 pb-6 md:px-2.5 md:pt-7 md:pb-9">
            <aside
              aria-label="Illustrative dashboard preview"
              className="animate-gpu-window relative isolate rounded-[22px] border border-white/15 bg-linear-to-br from-white/[0.07] via-white/2 to-[#8b8bff]/4 p-5 shadow-[0_32px_100px_rgba(0,0,0,0.6),0_0_70px_rgba(85,85,229,0.11)] backdrop-blur-lg"
            >
              <div className="flex gap-1.5 border-b border-white/10 pb-4.5">
                <i className="h-2 w-2 rounded-full bg-red-300" />
                <i className="h-2 w-2 rounded-full bg-amber-300" />
                <i className="h-2 w-2 rounded-full bg-emerald-300" />
              </div>

              <div className="my-5 flex items-center justify-between">
                <strong className="text-sm font-semibold">
                  Workspace overview
                </strong>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-zinc-200">
                  Illustrative preview
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[13px] border border-white/10 bg-linear-to-br from-white/4.5 to-white/1.5 p-4 transition hover:-translate-y-0.5 hover:border-white/25">
                  <small className="block text-[11px] text-zinc-500">
                    GPU status
                  </small>
                  <strong className="mt-1.5 block text-xl font-bold tracking-[-0.04em] md:text-2xl">
                    Available
                  </strong>
                </div>
                <div className="rounded-[13px] border border-white/10 bg-linear-to-br from-white/4.5 to-white/1.5 p-4 transition hover:-translate-y-0.5 hover:border-white/25">
                  <small className="block text-[11px] text-zinc-500">
                    Wallet balance
                  </small>
                  <strong className="mt-1.5 block text-xl font-bold tracking-[-0.04em] tabular-nums md:text-2xl">
                    ₹ 500.00
                  </strong>
                </div>
              </div>

              <div className="mt-2.5 rounded-[13px] border border-white/10 bg-linear-to-br from-white/4.5 to-white/1.5 p-4">
                <small className="block text-[11px] text-zinc-500">
                  Recent workload
                </small>
                <strong className="mt-1.5 flex items-center gap-2 text-[17px] font-bold tracking-[-0.04em]">
                  Video encode
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                    Completed
                  </span>
                </strong>
                <div className="relative mt-3.5 h-26.25 overflow-hidden rounded-[7px] border-b border-zinc-600 bg-[linear-gradient(180deg,rgba(158,158,255,0.1),transparent),linear-gradient(160deg,transparent_48%,#e4e4e7_49%,#e4e4e7_50%,transparent_51%)]">
                  <span className="animate-gpu-shimmer absolute inset-0 bg-linear-to-r from-transparent via-white/15 to-transparent" />
                </div>
              </div>
            </aside>

            <div
              aria-hidden="true"
              className="mx-auto mt-3.5 table rounded-[13px] border border-white/20 bg-zinc-900/80 px-3.5 py-2.5 text-xs text-zinc-200 shadow-[0_14px_40px_rgba(0,0,0,0.5)] backdrop-blur-md"
            >
              ◉ &nbsp; <b className="text-white">Workspace ready</b>{" "}
              &nbsp;·&nbsp; Live telemetry
            </div>

            <div
              aria-hidden="true"
              className="mt-6 flex items-center gap-3 overflow-hidden text-xs text-zinc-400 before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:to-white/20 after:h-px after:flex-1 after:bg-linear-to-l after:from-transparent after:to-white/20"
            >
              <span className="whitespace-nowrap rounded-full border border-white/10 bg-white/3 px-2.5 py-1.5">
                GPU SESSIONS
              </span>
              <span className="whitespace-nowrap rounded-full border border-white/10 bg-white/3 px-2.5 py-1.5">
                MEDIA JOBS
              </span>
              <span className="whitespace-nowrap rounded-full border border-white/10 bg-white/3 px-2.5 py-1.5">
                ONE WORKSPACE
              </span>
            </div>
          </div>
        </section>

        {/* Proof / Job Lifecycle Band */}
        <section className="border-y border-white/10 bg-linear-to-b from-[#17171b] to-[#111114] py-12 text-zinc-100 md:py-16">
          <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
            <div className="mb-7 flex flex-col items-start justify-between gap-4 md:mb-9 md:flex-row md:items-end">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-zinc-300">
                  A clear job lifecycle
                </div>
                <h2 className="mt-1.5 text-[clamp(26px,3vw,38px)] font-bold tracking-tighter">
                  Know what happens next.
                </h2>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/4 px-3 py-2 text-xs text-zinc-300">
                <i className="h-1.75 w-1.75 rounded-full bg-[#65e6a4] shadow-[0_0_14px_rgba(101,230,164,0.45)]" />
                Live pipeline stages
              </span>
            </div>

            <JobLifecycleRail />

            <p className="mt-6 text-[11px] text-zinc-500">
              Illustrative status only — real progress depends on the workload.
            </p>
          </div>
        </section>

        {/* Workloads */}
        <section
          id="workloads"
          className="scroll-mt-24 border-t border-white/10 py-16 md:py-22"
        >
          <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
            <div className="text-xs uppercase tracking-[0.16em] text-zinc-300">
              A focused compute workspace
            </div>
            <h2 className="my-2.5 text-[clamp(30px,4vw,44px)] font-bold leading-[1.1] tracking-tighter">
              From upload to output,{" "}
              <br />
              with a clear path.
            </h2>
            <p className="max-w-150 text-zinc-400">
              Choose a supported workload and see what will happen before it
              runs. Status, storage, and billing live in one place.
            </p>

            <div className="mt-7.5 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <article className="rounded-[18px] border border-zinc-800 bg-linear-to-br from-white/3 to-white/1 p-6 transition hover:border-[#55555f] hover:from-white/5 hover:to-white/2">
                <div className="mb-6.5 grid h-9.5 w-9.5 place-items-center rounded-xl border border-zinc-700 text-zinc-50">
                  ⌘
                </div>
                <h3 className="mb-2 text-lg font-semibold">GPU sessions</h3>
                <p className="text-sm text-zinc-400">
                  Launch an interactive environment, monitor its state, and stop
                  it when your work is done.
                </p>
              </article>

              <article className="rounded-[18px] border border-zinc-800 bg-linear-to-br from-white/3 to-white/1 p-6 transition hover:border-[#55555f] hover:from-white/5 hover:to-white/2">
                <div className="mb-6.5 grid h-9.5 w-9.5 place-items-center rounded-xl border border-zinc-700 text-zinc-50">
                  ↗
                </div>
                <h3 className="mb-2 text-lg font-semibold">Background jobs</h3>
                <p className="text-sm text-zinc-400">
                  Submit a supported video encoding or Blender rendering task
                  and track it through completion.
                </p>
              </article>

              <article className="rounded-[18px] border border-zinc-800 bg-linear-to-br from-white/3 to-white/1 p-6 transition hover:border-[#55555f] hover:from-white/5 hover:to-white/2">
                <div className="mb-6.5 grid h-9.5 w-9.5 place-items-center rounded-xl border border-zinc-700 text-zinc-50">
                  ◫
                </div>
                <h3 className="mb-2 text-lg font-semibold">
                  One clear account
                </h3>
                <p className="text-sm text-zinc-400">
                  Review your wallet, usage, jobs, and files with visible limits
                  and status.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Workflow Showcase */}
        <section
          id="showcase"
          className="scroll-mt-24 overflow-hidden border-t border-white/10 bg-[#101014] py-16 md:py-24"
        >
          <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-zinc-300">
                  The GPUCloud workflow
                </div>
                <h2 className="mt-1 text-[clamp(30px,4vw,44px)] font-bold tracking-tighter">
                  One job. A clear path.
                </h2>
              </div>
              <p className="max-w-107.5 text-sm text-zinc-400">
                A live-style view of how a workload moves from your workspace to
                an isolated worker and back as a finished result.
              </p>
            </div>

            <div
              aria-label="Illustration of the GPUCloud job flow"
              className="relative isolate mt-8 h-105 overflow-hidden rounded-[22px] border border-white/10 bg-[radial-gradient(ellipse_at_50%_50%,#292932_0,#151519_43%,#101014_78%)] md:h-90"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-size-[46px_46px] opacity-60 mask-[radial-gradient(ellipse_at_center,#000,transparent_78%)]"
              />

              <svg
                className="pointer-events-none absolute inset-0 z-1 h-full w-full opacity-75 md:opacity-100"
                viewBox="0 0 1000 390"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  className="animate-gpu-dash fill-none stroke-[#b8b6ff]/70 stroke-[1.2] [stroke-dasharray:5_8]"
                  d="M210 105 C330 105 345 160 500 190"
                />
                <path
                  className="animate-gpu-dash fill-none stroke-[#b8b6ff]/70 stroke-[1.2] [stroke-dasharray:5_8]"
                  d="M790 105 C670 105 655 160 500 190"
                />
                <path
                  className="animate-gpu-dash fill-none stroke-[#b8b6ff]/70 stroke-[1.2] [stroke-dasharray:5_8]"
                  d="M500 245 C500 286 500 292 500 326"
                />
              </svg>

              <article className="absolute left-[4%] top-[8%] z-2 w-33 rounded-[14px] border border-white/15 bg-[#17171b]/85 p-3 backdrop-blur-md md:left-[9%] md:top-[13%] md:w-37.5 md:p-3.5">
                <div className="mb-2.5 grid h-7 w-7 place-items-center rounded-[9px] bg-white/10 text-zinc-200">
                  ⌂
                </div>
                <b className="block text-[13px]">Your workspace</b>
                <span className="mt-1 block text-[11px] text-zinc-400">
                  Upload &amp; configure
                </span>
              </article>

              <article className="absolute right-[4%] top-[8%] z-2 w-33 rounded-[14px] border border-white/15 bg-[#17171b]/85 p-3 backdrop-blur-md md:right-[9%] md:top-[13%] md:w-37.5 md:p-3.5">
                <div className="mb-2.5 grid h-7 w-7 place-items-center rounded-[9px] bg-white/10 text-zinc-200">
                  ⇢
                </div>
                <b className="block text-[13px]">Job queue</b>
                <span className="mt-1 flex items-center text-[11px] text-zinc-400">
                  <i className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-[#72e2a1] shadow-[0_0_10px_#72e2a1]" />
                  Securely scheduled
                </span>
              </article>

              <article className="absolute left-[calc(50%-66px)] top-[38%] z-2 w-33 rounded-[14px] border border-[#aaa8ff]/40 bg-linear-to-br from-[#252538]/90 to-[#15151b]/90 p-3 shadow-[0_0_60px_rgba(105,105,237,0.12)] backdrop-blur-md md:left-[calc(50%-75px)] md:top-[40%] md:w-37.5 md:p-3.5">
                <div className="mb-2.5 grid h-7 w-7 place-items-center rounded-[9px] bg-white/10 text-zinc-200">
                  ▦
                </div>
                <b className="block text-[13px]">GPU worker</b>
                <span className="mt-1 block text-[11px] text-zinc-400">
                  Isolated compute
                </span>
              </article>

              <article className="absolute bottom-[7%] left-[calc(50%-66px)] z-2 w-33 rounded-[14px] border border-white/15 bg-[#17171b]/85 p-3 backdrop-blur-md md:bottom-[8%] md:left-[calc(50%-75px)] md:w-37.5 md:p-3.5">
                <div className="mb-2.5 grid h-7 w-7 place-items-center rounded-[9px] bg-white/10 text-zinc-200">
                  ↙
                </div>
                <b className="block text-[13px]">Your result</b>
                <span className="mt-1 block text-[11px] text-zinc-400">
                  Ready to download
                </span>
              </article>

              <div className="absolute bottom-3 left-3 z-2 font-mono text-[8px] uppercase tracking-[0.11em] text-[#898993] md:bottom-4 md:left-5 md:text-[10px]">
                Isolated Docker worker pipeline
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how"
          className="scroll-mt-24 border-t border-white/10 py-18 md:py-28"
        >
          <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
            <div className="text-xs uppercase tracking-[0.16em] text-zinc-300">
              How it works
            </div>
            <h2 className="my-2.5 text-[clamp(30px,4vw,44px)] font-bold leading-[1.1] tracking-tighter">
              Three steps. No guesswork.
            </h2>

            <div className="mt-7 grid grid-cols-1 gap-5.5 md:grid-cols-3">
              <article className="border-t border-zinc-600 pt-4">
                <b className="text-xs text-zinc-500">01 / CHOOSE</b>
                <h3 className="my-2 text-lg font-semibold">Pick a workload</h3>
                <p className="text-sm text-zinc-400">
                  Review availability, file requirements, and the cost
                  information shown before launch.
                </p>
              </article>

              <article className="border-t border-zinc-600 pt-4">
                <b className="text-xs text-zinc-500">02 / RUN</b>
                <h3 className="my-2 text-lg font-semibold">Watch progress</h3>
                <p className="text-sm text-zinc-400">
                  See session or job status and get clear guidance when a step
                  needs attention.
                </p>
              </article>

              <article className="border-t border-zinc-600 pt-4">
                <b className="text-xs text-zinc-500">03 / FINISH</b>
                <h3 className="my-2 text-lg font-semibold">
                  Download your result
                </h3>
                <p className="text-sm text-zinc-400">
                  Review the final output and usage record from your workspace.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Supported GPUs & Prepaid INR Pricing */}
        <section className="border-t border-white/10 py-14 md:py-18">
          <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-zinc-300">
                  Hardware &amp; pricing
                </div>
                <h2 className="mt-2 text-[clamp(26px,3vw,38px)] font-bold tracking-tighter">
                  Prepaid INR billing, no idle surprises.
                </h2>
              </div>
              <Link
                href="/pricing"
                className="text-sm font-medium text-zinc-300 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
              >
                View full pricing &amp; limits →
              </Link>
            </div>
            <div className="mt-7 grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <article className="rounded-[18px] border border-zinc-800 bg-linear-to-br from-white/3 to-white/1 p-5">
                <h3 className="text-sm font-semibold text-zinc-50">
                  Supported GPU Tiers
                </h3>
                <p className="mt-2 text-sm text-zinc-400">
                  Catalog spans RTX 2050, RTX 2060, RTX 3060, RTX 3090, RTX
                  4060, RTX 4090, A100, and H100 nodes alongside CPU-only batch
                  workers.
                </p>
              </article>
              <article className="rounded-[18px] border border-zinc-800 bg-linear-to-br from-white/3 to-white/1 p-5">
                <h3 className="text-sm font-semibold text-zinc-50">
                  Prepaid INR Wallet
                </h3>
                <p className="mt-2 text-sm text-zinc-400">
                  Top up via Razorpay (₹50–₹1,00,000) and pay only for active
                  compute time at ₹25/hr standard rate. Queue waiting time is
                  never billed, and CPU-mode jobs receive a 35% discount.
                </p>
              </article>
              <article className="rounded-[18px] border border-zinc-800 bg-linear-to-br from-white/3 to-white/1 p-5">
                <h3 className="text-sm font-semibold text-zinc-50">
                  Storage &amp; Cleanup
                </h3>
                <p className="mt-2 text-sm text-zinc-400">
                  Default single-file limits are 50 MiB for batch job inputs and
                  outputs, plus 5 MiB workspace storage. Inputs are purged
                  automatically once a job finishes, fails, or is cancelled.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Newsletter */}
        <section className="bg-[#f1f3f5] py-9 text-[#111318] md:py-10">
          <div className="mx-auto grid w-[min(1160px,calc(100%-28px))] grid-cols-1 items-center gap-6 md:w-[min(1160px,calc(100%-40px))] md:grid-cols-2 md:gap-12">
            <div>
              <div className="text-xs uppercase tracking-[0.16em] text-[#555b64]">
                GPUCloud notes
              </div>
              <h2 className="my-3 text-[clamp(30px,3.6vw,44px)] font-bold leading-[1.02] tracking-[-0.055em]">
                Good compute.{" "}
                <br />
                Clear updates.
              </h2>
              <p className="max-w-105 text-[#62666e]">
                Occasional product news and practical notes for GPUCloud users.
              </p>
            </div>

            <NewsletterForm />
          </div>
        </section>

        {/* CTA */}
        <section
          id="trust"
          className="scroll-mt-24 border-t border-white/10 pt-20 pb-16 md:pt-28 md:pb-18"
        >
          <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
            <div className="relative overflow-hidden rounded-[22px] bg-linear-to-r from-[#f4f4f5] to-[#dce3f2] p-7.5 text-zinc-950 md:flex md:items-center md:justify-between md:gap-6 md:p-13.5">
              <div>
                <div className="text-xs uppercase tracking-[0.16em] text-zinc-600">
                  Ready when you are
                </div>
                <h2 className="my-2.5 text-3xl font-bold tracking-[-0.04em] md:text-[34px]">
                  Make your next compute run clear.
                </h2>
                <p className="text-zinc-600">
                  Explore the workspace and see the available options.
                </p>
              </div>
              <Link
                href="/auth/register"
                className="relative z-1 mt-4.5 inline-flex items-center justify-center rounded-[10px] border border-zinc-950 bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 md:mt-0"
              >
                Open workspace&nbsp; →
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-7 bg-[#f1f3f5] pt-11 pb-6 text-[#15171b]">
        <div className="mx-auto w-[min(1160px,calc(100%-28px))] md:w-[min(1160px,calc(100%-40px))]">
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 pb-9.5 md:grid-cols-[1.35fr_repeat(5,1fr)] md:gap-5">
            <div className="col-span-2 min-h-22.5 md:col-span-1 md:min-h-46.25">
              <a
                href="#top"
                className="flex items-center gap-2.5 text-xl font-extrabold tracking-[-0.04em] text-[#15171b]"
              >
                <span className="grid h-8.5 w-8.5 place-items-center rounded-[11px] bg-[#15171b] text-base font-black text-[#f1f3f5]">
                  G
                </span>
                <span>GPUCloud</span>
              </a>
              <p className="mt-3 text-xs text-[#6d727a]">
                Compute, with clarity.
              </p>
            </div>

            <div>
              <h3 className="mb-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5a6069]">
                Platform
              </h3>
              <a
                href="#workloads"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                About the platform
              </a>
              <a
                href="#how"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                How it works
              </a>
              <Link
                href="/security"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Security overview
              </Link>
            </div>

            <div>
              <h3 className="mb-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5a6069]">
                Workspace
              </h3>
              <Link
                href="/instances"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                GPU sessions
              </Link>
              <Link
                href="/jobs"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Jobs
              </Link>
              <Link
                href="/storage"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Storage
              </Link>
              <Link
                href="/pricing"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Pricing &amp; Limits
              </Link>
            </div>

            <div>
              <h3 className="mb-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5a6069]">
                Resources
              </h3>
              <Link
                href="/workloads"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Workloads
              </Link>
              <Link
                href="/guides/what-is-gpu-cloud"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                What Is a GPU Cloud?
              </Link>
              <Link
                href="/security"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Security &amp; Isolation
              </Link>
              <Link
                href="/faq"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                FAQ
              </Link>
            </div>

            <div>
              <h3 className="mb-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5a6069]">
                Access
              </h3>
              <Link
                href="/auth/login"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Sign in
              </Link>
              <Link
                href="/auth/register"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Create account
              </Link>
              <Link
                href="/auth/verify-email"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Verify email
              </Link>
            </div>

            <div>
              <h3 className="mb-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5a6069]">
                Policies
              </h3>
              <Link
                href="/privacy"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="my-2 block text-[13px] text-[#6d727a] transition-colors hover:text-[#111318]"
              >
                Terms of Service
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-2 border-t border-[#d5d8dc] pt-5 text-xs text-[#6d727a] md:grid md:grid-cols-3 md:items-center">
            <span />
            <span className="md:text-center">© 2026 GPUCloud</span>
            <span className="md:text-right">Compute, with clarity.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
