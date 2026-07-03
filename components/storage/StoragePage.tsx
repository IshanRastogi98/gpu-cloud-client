"use client";

import { useState, useEffect } from "react";
import { HardDrive } from "lucide-react";
import { StorageUsageBar } from "./StorageUsageBar";
import { FileTable } from "./FileTable";
import { WorkspaceUpload } from "./WorkspaceUpload";
import type { StorageFile } from "@/types/storage";
import { toast } from "sonner";

export function StoragePage() {
  const [files, setFiles] = useState<StorageFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [usedMb, setUsedMb] = useState(0);

  const MAX_MB = 256;

  const fetchStorage = async () => {
    // In a real implementation, this would fetch from /api/storage/files
    // We mock it for the UI prototype since R2 list API wasn't required in SP3.
    try {
      setLoading(true);
      // Simulating network delay
      await new Promise((r) => setTimeout(r, 500));

      const mockFiles: StorageFile[] = [
        {
          name: "dataset.zip",
          key: "ds.zip",
          size: 120 * 1024 * 1024,
          uploadedAt: new Date().toISOString(),
        },
        {
          name: "render_output.mp4",
          key: "out.mp4",
          size: 45 * 1024 * 1024,
          uploadedAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ];

      setFiles(mockFiles);
      setUsedMb(mockFiles.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024));
    } catch (err) {
      toast.error("Failed to load storage data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStorage();
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <HardDrive className="w-8 h-8 text-violet-400" />
            Workspace Storage
          </h1>
          <p className="text-white/50 mt-2 text-lg">
            Manage files used for jobs and rendering.
          </p>
        </div>
        <WorkspaceUpload
          onUploadComplete={fetchStorage}
          disabled={usedMb >= MAX_MB}
        />
      </div>

      <div className="bg-white/5 border border-white/10 p-6 rounded-xl backdrop-blur-sm">
        <h3 className="text-lg font-medium text-white mb-4">Capacity</h3>
        <StorageUsageBar usedMb={usedMb} maxMb={MAX_MB} />
      </div>

      <div className="space-y-4">
        <h3 className="text-xl font-semibold text-white">Your Files</h3>
        <FileTable
          files={files}
          loading={loading}
          onFileDeleted={fetchStorage}
        />
      </div>
    </div>
  );
}
