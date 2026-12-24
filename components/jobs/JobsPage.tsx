"use client";

import { useState, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import axios from "axios";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import type { ApiResponse } from "@/types/api";
import type { Job } from "@/types/job";
import { JobList } from "./JobList";
import { SubmitJobForm } from "./SubmitJobForm";

type JobFilter = "all" | "active" | "completed" | "ended";

export function JobsPage() {
  const { status } = useSession();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<JobFilter>("all");

  const fetchJobs = useCallback(async () => {
    try {
      const res = await axios.get<ApiResponse<Job[]>>("/api/jobs/my");
      if (res.data?.success && res.data.data) {
        setJobs(res.data.data);
      } else {
        toast.error(res.data?.message || "Failed to fetch jobs");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const httpStatus = err.response?.status;
        if (httpStatus === 401) {
          return;
        }
        const msg =
          (err.response?.data as ApiResponse | undefined)?.message ||
          err.message ||
          "Failed to fetch jobs";
        if (httpStatus && httpStatus >= 400 && httpStatus < 500) {
          logger.info({ status: httpStatus, msg }, "[JobsPage]");
        } else {
          logger.error({ status: httpStatus, msg }, "[JobsPage]");
        }
        toast.error(msg);
      } else {
        logger.error(
          { msg: err instanceof Error ? err.message : String(err) },
          "[JobsPage]",
        );
        toast.error("Failed to fetch jobs");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useVisibleInterval(fetchJobs, 5000, status === "authenticated");

  const activeCount = jobs.filter((j) =>
    ["pending", "queued", "starting", "processing"].includes(j.status),
  ).length;
  const completedCount = jobs.filter((j) => j.status === "completed").length;

  const filteredJobs = useMemo(() => {
    switch (filter) {
      case "active":
        return jobs.filter((j) =>
          ["pending", "queued", "starting", "processing"].includes(j.status),
        );
      case "completed":
        return jobs.filter((j) => j.status === "completed");
      case "ended":
        return jobs.filter((j) =>
          ["cancelled", "failed"].includes(j.status),
        );
      default:
        return jobs;
    }
  }, [jobs, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.03em] text-zinc-50">
            Jobs
          </h1>
          <p className="mt-1 text-[13px] text-zinc-400">
            Submit background video encoding or Blender rendering jobs and track
            their execution.
          </p>
        </div>

        <SubmitJobForm onJobSubmitted={fetchJobs} />
      </div>

      {/* 3 KPI cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Total jobs</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {jobs.length}
          </div>
          <div className="mt-1.5 text-xs text-zinc-500">
            All recorded submissions
          </div>
        </div>

        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Active / Queued</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {activeCount}
          </div>
          <div className="mt-1.5 text-xs text-[#65e6a4]">
            {activeCount > 0 ? "Pipeline running" : "Queue idle"}
          </div>
        </div>

        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Completed</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {completedCount}
          </div>
          <div className="mt-1.5 text-xs text-zinc-500">
            Ready to download
          </div>
        </div>
      </div>

      <section className="gpu-panel rounded-[16px] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-100">
              Your job queue
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Expand any row to view pipeline stages, parameters, or errors.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "completed", label: "Completed" },
                { id: "ended", label: "Cancelled / Failed" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs transition-colors ${
                  filter === tab.id
                    ? "bg-zinc-100 font-semibold text-zinc-950"
                    : "border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <JobList jobs={filteredJobs} loading={loading} onRefresh={fetchJobs} />
      </section>
    </div>
  );
}
