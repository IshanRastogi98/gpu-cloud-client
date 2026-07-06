"use client";

import { logger } from "@/lib/logger";
import { useState, useEffect, useMemo } from "react";
import { HardDrive } from "lucide-react";
import { StorageUsageBar } from "./StorageUsageBar";
import { FileTable } from "./FileTable";
import { WorkspaceUpload } from "./WorkspaceUpload";
import type { BucketStorage, StorageUsage } from "@/types/storage";
import { toast } from "sonner";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";

export function StoragePage() {
  const [buckets, setBuckets] = useState<BucketStorage[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStorage = async () => {
    try {
      setLoading(true);
      const res =
        await axios.get<ApiResponse<StorageUsage>>("/api/storage/files");

      if (res.data?.success && res.data.data) {
        setBuckets(res.data.data.buckets);
        logger.info(
          { buckets: res.data.data.buckets },
          "[StoragePage] buckets loaded",
        );
      } else {
        toast.error(res.data?.message || "Failed to load storage data");
      }
    } catch (err) {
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
    fetchStorage();
  }, []);

  const allFiles = useMemo(() => {
    return buckets
      .flatMap((b) => b.files)
      .map((file) => {
        return {
          ...file,
        };
      })
      .sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      );
  }, [buckets]);
  logger.info({ files: allFiles }, "[StoragePage] all files loaded");

  // Find general bucket to see if we can upload
  const generalBucket = buckets.find((b) => b.bucketId === "general");

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <HardDrive className="w-8 h-8 text-violet-400" />
            Workspace Storage
          </h1>
          <p className="text-white/50 mt-2 text-lg">
            Manage files across all your drives.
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {buckets.map((bucket) => (
          <div
            key={bucket.bucketId}
            className="bg-white/5 border border-white/10 p-6 rounded-xl backdrop-blur-sm"
          >
            <h3 className="text-lg font-medium text-white mb-4">
              {bucket.bucketName} Drive
            </h3>
            <StorageUsageBar usedMb={bucket.usedMb} maxMb={bucket.limitMb} />
          </div>
        ))}
        {loading &&
          buckets.length === 0 &&
          [1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-white/5 border border-white/10 p-6 rounded-xl h-[120px] animate-pulse"
            />
          ))}
      </div>

      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-white">All Files</h3>
        <FileTable
          files={allFiles}
          loading={loading}
          onFileDeleted={fetchStorage}
        />
      </div>
    </div>
  );
}
