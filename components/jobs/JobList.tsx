"use client";

import type { Job } from "@/types/job";
import { Skeleton } from "@/components/ui/skeleton";
import { JobRow } from "./JobRow";

export function JobList({
  jobs,
  loading,
  onRefresh,
}: {
  jobs: Job[];
  loading: boolean;
  onRefresh: () => void;
}) {
  if (loading && jobs.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-[12px] bg-zinc-900" />
        ))}
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="rounded-[12px] border border-dashed border-zinc-800 p-10 text-center">
        <p className="text-sm font-medium text-zinc-400">No jobs found.</p>
        <p className="mt-1 text-xs text-zinc-500">
          Submit a new job above to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} onActionComplete={onRefresh} />
      ))}
    </div>
  );
}
