"use client";
import { logger } from "@/lib/logger";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { List } from "lucide-react";
import { SubmitJobForm } from "./SubmitJobForm";
import { JobList } from "./JobList";
import type { Job } from "@/types/job";
import { toast } from "sonner";

export function JobsPage() {
  const { data: session } = useSession();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = async () => {
    if (!session?.user?.email) return;
    try {
      const res = await axios.get<ApiResponse<Job[]>>(
        `/api/jobs/user/${encodeURIComponent(session.user.email)}`,
      );
      if (res.data?.success) {
        setJobs(res.data.data ?? []);
      } else {
        toast.error(res.data?.message || "Failed to fetch jobs");
      }
    } catch (err) {
      logger.error({ err: err }, "[JobsPage]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to fetch jobs");
      } else {
        toast.error("Failed to fetch jobs");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const int = setInterval(fetchJobs, 3000); // refreshing every 3000ms
    return () => clearInterval(int);
  }, [session?.user?.email]);

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <List className="w-8 h-8 text-violet-400" />
            Background Jobs
          </h1>
          <p className="text-white/50 mt-2 text-lg">
            Submit and track rendering and compute tasks.
          </p>
        </div>
        <SubmitJobForm onJobSubmitted={fetchJobs} />
      </div>

      <div className="space-y-6">
        <JobList jobs={jobs} loading={loading} onRefresh={fetchJobs} />
      </div>
    </div>
  );
}
