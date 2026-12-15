"use client";

import { useState, useEffect, useMemo } from "react";
import axios, { type AxiosError } from "axios";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import type { BucketStorage, StorageUsage } from "@/types/storage";
import type { ApiResponse } from "@/types/api";
import { StorageUsageBar } from "./StorageUsageBar";
import { FileTable } from "./FileTable";
import { WorkspaceUpload } from "./WorkspaceUpload";

type FilterBucket = "all" | "uploads" | "results" | "general";

export function StoragePage() {
  const [buckets, setBuckets] = useState<BucketStorage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterBucket>("all");

  const fetchStorage = async () => {
    try {
      const res =
        await axios.get<ApiResponse<StorageUsage>>("/api/storage/files");

      if (res.data?.success && res.data.data) {
        setBuckets(res.data.data.buckets);
      } else {
        toast.error(res.data?.message || "Failed to load storage data");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[StoragePage]");
      if (axios.isAxiosError(err)) {
        const axiosError = err as AxiosError<ApiResponse>;
        toast.error(
          axiosError.response?.data?.message || "Failed to load storage data",
        );
      } else {
        toast.error("Failed to load storage data");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    axios
      .get<ApiResponse<StorageUsage>>("/api/storage/files")
      .then((res) => {
        if (!active) return;
        if (res.data?.success && res.data.data) {
          setBuckets(res.data.data.buckets);
        } else {
          toast.error(res.data?.message || "Failed to load storage data");
        }
      })
      .catch((err: unknown) => {
        logger.error({ err }, "[StoragePage]");
        if (active) toast.error("Failed to load storage data");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredFiles = useMemo(() => {
    return buckets
      .filter((b) => filter === "all" || b.bucketId === filter)
      .flatMap((b) =>
        b.files.map((file) => ({
          ...file,
          bucketName: b.bucketName,
        })),
      )
      .sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      );
  }, [buckets, filter]);

  const generalBucket = buckets.find((b) => b.bucketId === "general");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.03em] text-zinc-50">
            Storage
          </h1>
          <p className="mt-1 text-[13px] text-zinc-400">
            Manage files across your workspace, job inputs, and rendered
            outputs.
          </p>
        </div>

        <WorkspaceUpload
          onUploadComplete={fetchStorage}
          disabled={
            generalBucket
              ? generalBucket.usedMb >= generalBucket.limitMb
              : false
          }
        />
      </div>

      {/* 3 Bucket KPI cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {buckets.map((bucket) => (
          <div key={bucket.bucketId} className="gpu-panel rounded-[14px] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-medium text-zinc-400">
                {bucket.bucketName} Drive
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                {bucket.files.length} file
                {bucket.files.length === 1 ? "" : "s"}
              </span>
            </div>
            <StorageUsageBar
              usedMb={bucket.usedMb}
              limitMb={bucket.limitMb}
            />
          </div>
        ))}
      </div>

      {/* Workspace files panel with filter pills */}
      <section className="gpu-panel rounded-[16px] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-zinc-100">
              Workspace files
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Download outputs or delete unused files to free quota.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "All files" },
                { id: "uploads", label: "Inputs" },
                { id: "results", label: "Results" },
                { id: "general", label: "Workspace" },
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

        <FileTable
          files={filteredFiles}
          loading={loading}
          onFileDeleted={fetchStorage}
        />
      </section>
    </div>
  );
}
