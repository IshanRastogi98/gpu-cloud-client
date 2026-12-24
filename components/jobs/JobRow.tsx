"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import {
  ChevronDown,
  ChevronUp,
  FileCode,
  Trash2,
  RotateCw,
  Ban,
} from "lucide-react";
import { logger } from "@/lib/logger";
import type { ApiResponse } from "@/types/api";
import type { Job } from "@/types/job";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ProgressPipeline } from "./ProgressPipeline";
import { DownloadButton } from "./DownloadButton";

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
  const [cancelling, setCancelling] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const handleDelete = async () => {
    setConfirmDeleteOpen(false);
    setDeleting(true);
    try {
      const res = await axios.delete<ApiResponse>(`/api/jobs/${job.id}`);
      if (res.data?.success) {
        toast.success("Job deleted");
        onActionComplete();
      } else {
        toast.error(res.data?.message || "Failed to delete job");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[JobRow.handleDelete]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to delete job");
      } else {
        toast.error("Failed to delete job");
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleCancel = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setCancelling(true);
    try {
      const res = await axios.post<ApiResponse>(`/api/jobs/${job.id}/cancel`);
      if (res.data?.success) {
        toast.success("Job cancelled");
        onActionComplete();
      } else {
        toast.error(res.data?.message || "Failed to cancel job");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[JobRow.handleCancel]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to cancel job");
      } else {
        toast.error("Failed to cancel job");
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleRetry = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setRetrying(true);
    try {
      const res = await axios.post<ApiResponse>(`/api/jobs/${job.id}/retry`);
      if (res.data?.success) {
        toast.success("Job re-queued");
        onActionComplete();
      } else {
        toast.error(res.data?.message || "Failed to retry job");
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const msg =
          (err.response?.data as ApiResponse | undefined)?.message ||
          err.message ||
          "Failed to retry job";
        if (status && status >= 400 && status < 500) {
          logger.info({ status, msg, jobId: job.id }, "[JobRow.handleRetry]");
        } else {
          logger.error({ status, msg, jobId: job.id }, "[JobRow.handleRetry]");
        }
        toast.error(msg);
      } else {
        logger.error(
          { msg: err instanceof Error ? err.message : String(err), jobId: job.id },
          "[JobRow.handleRetry]",
        );
        toast.error("Failed to retry job");
      }
    } finally {
      setRetrying(false);
    }
  };

  const statusBadgeClass = (() => {
    switch (job.status) {
      case "completed":
        return "border-[#65e6a4]/30 bg-[#65e6a4]/10 text-[#65e6a4]";
      case "failed":
        return "border-red-500/30 bg-red-500/10 text-red-300";
      case "cancelled":
        return "border-amber-500/30 bg-amber-500/10 text-amber-300";
      case "processing":
        return "border-zinc-500/40 bg-zinc-200/10 text-zinc-100";
      default:
        return "border-zinc-700 bg-zinc-900 text-zinc-300";
    }
  })();

  const isCancellable = ["pending", "queued", "starting", "processing"].includes(
    job.status,
  );
  const busy = deleting || retrying || cancelling;

  return (
    <>
      <div
        onClick={() => !expanded && setExpanded(true)}
        className={`overflow-hidden rounded-[12px] border bg-[#0d0d10] transition-colors ${
          expanded
            ? "border-zinc-700"
            : "cursor-pointer border-zinc-800 hover:border-zinc-700"
        }`}
      >
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="hidden rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-300 sm:block">
              <FileCode className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold text-zinc-100">
                  {job.jobName}
                </h3>
                {job.computeMode && (
                  <span className="rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                    {job.computeMode}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                <span className="capitalize">
                  {job.jobType.replace(/[-_]/g, " ")}
                </span>
                <span>·</span>
                <span className="tabular-nums">
                  {(job.fileSize / (1024 * 1024)).toFixed(2)} MB
                </span>
                <span>·</span>
                <span>
                  {formatDistanceToNow(new Date(job.createdAt), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-2.5 sm:shrink-0 sm:justify-end sm:border-t-0 sm:pt-0">
            <Badge variant="outline" className={statusBadgeClass}>
              {job.status === "processing" ? `${job.progress}%` : job.status}
            </Badge>

            {job.status === "completed" && <DownloadButton jobId={job.id} />}

            {isCancellable && (
              <Button
                variant="ghost"
                size="icon"
                title="Cancel job"
                aria-label="Cancel job"
                className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-amber-300"
                onClick={handleCancel}
                disabled={busy}
              >
                <Ban className="h-4 w-4" />
              </Button>
            )}

            {job.status === "failed" && (
              <Button
                variant="ghost"
                size="icon"
                title="Retry job"
                aria-label="Retry job"
                className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-[#65e6a4]"
                onClick={handleRetry}
                disabled={busy}
              >
                <RotateCw className="h-4 w-4" />
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              title="Delete job"
              aria-label="Delete job"
              className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-red-400"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDeleteOpen(true);
              }}
              disabled={busy}
            >
              <Trash2 className="h-4 w-4" />
            </Button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded(!expanded);
              }}
              aria-label={expanded ? "Collapse job details" : "Expand job details"}
              className="rounded p-1 text-zinc-500 hover:text-zinc-200"
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="space-y-4 border-t border-zinc-800/80 bg-[#09090b]/60 px-4 py-4">
            <ProgressPipeline status={job.status} />

            <div className="grid grid-cols-1 gap-2 text-xs text-zinc-400 sm:grid-cols-3">
              <div>
                <span className="text-zinc-500">Input: </span>
                <span className="font-mono text-zinc-200">
                  {job.fileName || job.jobName}
                </span>
              </div>
              {job.effectiveRatePaise != null && (
                <div>
                  <span className="text-zinc-500">Rate: </span>
                  <span className="tabular-nums text-zinc-200">
                    ₹{(job.effectiveRatePaise / 100).toFixed(2)}/hr
                  </span>
                </div>
              )}
              {job.durationSec != null && (
                <div>
                  <span className="text-zinc-500">Duration: </span>
                  <span className="tabular-nums text-zinc-200">
                    {job.durationSec}s
                  </span>
                </div>
              )}
            </div>

            {job.errorMessage && (
              <div className="rounded-[10px] border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-300">
                <strong>Error:</strong> {job.errorMessage}
              </div>
            )}
          </div>
        )}
      </div>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent className="border-zinc-800 bg-[#141418] text-zinc-50">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete job &ldquo;{job.jobName}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              This will permanently remove this job record and any associated
              files.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-zinc-800 bg-transparent text-zinc-300 hover:bg-zinc-900">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 text-white hover:bg-red-500"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
