"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const RAIL_STEPS = [
  { code: "01", title: "Queued", desc: "Request received" },
  { code: "02", title: "Prepared", desc: "Input validated" },
  { code: "03", title: "Rendering", desc: "GPU worker running" },
  { code: "04", title: "Ready", desc: "Result available" },
] as const;

export function JobLifecycleRail() {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0.68);
  const [activeIndex, setActiveIndex] = useState(2);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    let frame = 0;
    const updateRail = () => {
      frame = 0;
      const box = rail.getBoundingClientRect();
      const vh = window.innerHeight;
      const nextProgress = Math.max(0, Math.min(1, (vh - box.top) / (vh + box.height)));
      setProgress(nextProgress);
      const nextActive =
        nextProgress < 0.24 ? 0 : nextProgress < 0.48 ? 1 : nextProgress < 0.65 ? 2 : 3;
      setActiveIndex(nextActive);
    };

    const scheduleRail = () => {
      if (!frame) frame = requestAnimationFrame(updateRail);
    };

    window.addEventListener("scroll", scheduleRail, { passive: true });
    window.addEventListener("resize", scheduleRail, { passive: true });
    updateRail();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleRail);
      window.removeEventListener("resize", scheduleRail);
    };
  }, []);

  return (
    <div
      ref={railRef}
      aria-label="Illustrative job progress"
      className="relative grid grid-cols-1 gap-4.5 py-2 pl-6.5 md:grid-cols-4 md:gap-4.5 md:pl-0 md:pt-7.5"
    >
      {/* Horizontal desktop track / vertical mobile track */}
      <div className="pointer-events-none absolute left-2 top-2.5 bottom-2.5 w-0.5 overflow-hidden bg-white/15 md:left-2.5 md:right-[24%] md:top-2.75 md:bottom-auto md:h-0.5 md:w-auto">
        <span
          className="hidden h-full w-full origin-left bg-linear-to-r from-[#65e6a4] to-white transition-transform duration-75 ease-linear md:block"
          style={{ transform: `scaleX(${progress.toFixed(3)})` }}
        />
        <span
          className="block h-full w-full origin-top bg-linear-to-b from-[#65e6a4] to-white transition-transform duration-75 ease-linear md:hidden"
          style={{ transform: `scaleY(${progress.toFixed(3)})` }}
        />
      </div>

      {RAIL_STEPS.map((step, idx) => {
        const isDone = idx < activeIndex;
        const isActive = idx === activeIndex;
        return (
          <div
            key={step.code}
            className={`relative flex min-w-0 flex-col gap-1.5 ${
              isDone || isActive ? "text-zinc-100" : "text-zinc-500"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute -left-5.5 top-0.75 h-2.75 w-2.75 rounded-full border-2 shadow-[0_0_0_5px_#17171b] md:-top-6 md:left-1 ${
                isDone
                  ? "border-[#65e6a4] bg-[#65e6a4]"
                  : isActive
                    ? "animate-gpu-rail-pulse border-white bg-white"
                    : "border-[#666670] bg-[#29292f]"
              }`}
            />
            <b className="font-mono text-[10px] tracking-[0.12em] text-zinc-400">
              {step.code}
            </b>
            <strong className="text-[15px] font-semibold">{step.title}</strong>
            <small className="text-xs text-zinc-400">{step.desc}</small>
          </div>
        );
      })}
    </div>
  );
}

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    toast.info("Product updates signup is preview-only right now.");
    setEmail("");
  };

  return (
    <form onSubmit={handleSubmit}>
      <label className="flex items-center gap-2.5 border-b border-[#777b82] py-2">
        <input
          type="email"
          autoComplete="email"
          aria-label="Email address"
          placeholder="you@example.com"
          required
          suppressHydrationWarning
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (submitted) setSubmitted(false);
          }}
          className="min-w-0 flex-1 bg-transparent px-0.5 py-2.5 text-sm text-[#101114] placeholder:text-[#7a7f87] focus:outline-none"
        />
        <button
          type="submit"
          suppressHydrationWarning
          className="min-h-10 shrink-0 cursor-pointer bg-[#111318] px-4.5 text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#343943]"
        >
          Subscribe
        </button>
      </label>
      <p className="mt-2.5 text-[11px] text-[#747982]">
        {submitted
          ? "Thanks — product notes signup is not yet connected."
          : "Product updates and release notes for GPUCloud users."}
      </p>
    </form>
  );
}

