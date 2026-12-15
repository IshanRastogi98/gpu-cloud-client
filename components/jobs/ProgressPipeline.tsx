"use client";

import type { JobStatus } from "@/types/job";
import { Check, Loader2, X, Ban } from "lucide-react";

const STAGES: JobStatus[] = ["pending", "queued", "processing", "completed"];

export function ProgressPipeline({ status }: { status: JobStatus }) {
  if (status === "failed") {
    return (
      <div className="flex items-center gap-2 text-xs text-red-300">
        <span className="grid h-5 w-5 place-items-center rounded-full border border-red-500/40 bg-red-500/10">
          <X className="h-3 w-3" />
        </span>
        <span>Job execution failed</span>
      </div>
    );
  }

  if (status === "cancelled") {
    return (
      <div className="flex items-center gap-2 text-xs text-amber-300">
        <span className="grid h-5 w-5 place-items-center rounded-full border border-amber-500/40 bg-amber-500/10">
          <Ban className="h-3 w-3" />
        </span>
        <span>Job cancelled before completion</span>
      </div>
    );
  }

  const currentIndex = STAGES.indexOf(status);

  return (
    <div className="flex w-full items-center">
      {STAGES.map((stage, i) => {
        const isDone =
          currentIndex > i ||
          (status === "completed" && i === STAGES.length - 1);
        const isActive = currentIndex === i && status !== "completed";

        return (
          <div key={stage} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs ${
                  isDone
                    ? "border-[#65e6a4] bg-[#65e6a4]/15 text-[#65e6a4]"
                    : isActive
                      ? "border-zinc-200 bg-zinc-800 text-zinc-100"
                      : "border-zinc-800 bg-zinc-900 text-zinc-600"
                }`}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" />
                ) : isActive ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                )}
              </div>
              <span
                className={`text-[10px] font-medium capitalize ${
                  isDone || isActive ? "text-zinc-200" : "text-zinc-600"
                }`}
              >
                {stage}
              </span>
            </div>

            {i < STAGES.length - 1 && (
              <div
                className={`mx-2 -mt-5 h-[2px] flex-1 ${
                  currentIndex > i ? "bg-[#65e6a4]/60" : "bg-zinc-800"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
