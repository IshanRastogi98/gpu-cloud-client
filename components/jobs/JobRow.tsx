import { logger } from "@/lib/logger";
import { useState } from "react";
import type { Job } from "@/types/job";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileCode,
  ChevronDown,
  ChevronUp,
  Trash2,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { ProgressPipeline } from "./ProgressPipeline";
import { DownloadButton } from "./DownloadButton";
import { formatDistanceToNow } from "date-fns";

export function JobRow({
  job,
  onActionComplete,
}: {
  job: Job;
  onActionComplete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to retry this job?")) return;

    setRetrying(true);
    try {
      const res = await axios.post<ApiResponse>(`/api/jobs/${job.id}/retry`);
      if (res.data?.success) {
        toast.success("Job retried successfully");
        onActionComplete();
      } else {
        toast.error(res.data?.message || "Failed to retry job");
      }
    } catch (err) {
      logger.error({ err: err }, "[JobRow]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to retry job");
      } else {
        toast.error("Failed to retry job");
      }
    } finally {
      setRetrying(false);
    }
  };
  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this job?")) return;

    setDeleting(true);
    try {
      const res = await axios.delete<ApiResponse>(`/api/jobs/${job.id}`, {});
      if (res.data?.success) {
        toast.success("Job deleted successfully");
        onActionComplete();
      } else {
        toast.error(res.data?.message || "Failed to delete job");
      }
    } catch (err) {
      logger.error({ err: err }, "[JobRow]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to delete job");
      } else {
        toast.error("Failed to delete job");
      }
    } finally {
      setDeleting(false);
    }
  };

  const getStatusColor = () => {
    switch (job.status) {
      case "completed":
        return "border-green-500/50 text-green-400 bg-green-500/10";
      case "failed":
        return "border-red-500/50 text-red-400 bg-red-500/10";
      case "processing":
        return "border-violet-500/50 text-violet-400 bg-violet-500/10";
      default:
        return "border-white/20 text-white/70 bg-white/5";
    }
  };

  return (
    <Card
      className={`bg-white/5 border-white/10 backdrop-blur-sm overflow-hidden transition-all duration-300 ${expanded ? "border-white/20 ring-1 ring-white/10" : "hover:border-white/20 hover:bg-white/10 cursor-pointer"}`}
      onClick={() => !expanded && setExpanded(true)}
    >
      <CardContent className="p-0">
        {/* Compact Header Row */}
        <div className="p-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-1 overflow-hidden">
            <div className="p-2 bg-violet-500/10 rounded-lg text-violet-400 hidden sm:block">
              <FileCode className="w-5 h-5" />
            </div>
            <div className="truncate">
              <h3 className="font-semibold text-white truncate text-base">
                {job.jobName}
              </h3>
              <h4 className="font-semibold text-white truncate text-base">
                {(job.fileSize / 1000 / 1000 / 1000).toFixed(2)} GB
              </h4>
              <div className="flex items-center gap-2 text-xs text-white/50 mt-1">
                <span className="capitalize">
                  {job.jobType.replace("_", " ")}
                </span>
                <span>•</span>
                <span>
                  {formatDistanceToNow(new Date(job.createdAt), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Badge variant="outline" className={getStatusColor()}>
              {job.status === "processing" ? `${job.progress}%` : job.status}
            </Badge>

            {job.status === "completed" && <DownloadButton jobId={job.id} />}

            <Button
              variant="ghost"
              size="icon"
              className="text-white/40 hover:text-red-400 hover:bg-white/5"
              onClick={handleDelete}
              disabled={deleting || retrying}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
            {job.status === "failed" && (
              <Button
                variant="ghost"
                size="icon"
                className="text-white/40 hover:text-green-400 hover:bg-white/5"
                onClick={handleRetry}
                disabled={retrying || deleting}
              >
                <RotateCw className="w-4 h-4" />
              </Button>
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
              className="text-white/40 hover:text-white p-1"
            >
              {expanded ? (
                <ChevronUp className="w-5 h-5" />
              ) : (
                <ChevronDown className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Expanded Pipeline Details */}
        {expanded && (
          <div className="px-4 sm:px-6 pb-6 pt-2 border-t border-white/5 bg-black/20">
            <div className="mt-4">
              <h4 className="text-sm font-medium text-white/70 mb-4">
                Pipeline Execution Stages
              </h4>
              <ProgressPipeline
                stages={job.stages}
                currentStatus={job.status}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
