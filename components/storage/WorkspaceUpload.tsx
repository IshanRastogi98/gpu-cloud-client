"use client";

import { useState } from "react";
import axios, { type AxiosError } from "axios";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { logger } from "@/lib/logger";
import type { ApiResponse } from "@/types/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileUploader } from "@/components/jobs/FileUploader";

export function WorkspaceUpload({
  onUploadComplete,
  disabled,
}: {
  onUploadComplete: () => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleUpload = async () => {
    if (!file) return toast.error("Please select a file");

    setUploading(true);
    setProgress(10);

    try {
      const preRes = await axios.post<ApiResponse<{ uploadUrl: string }>>(
        "/api/upload/presign",
        {
          fileName: file.name,
          fileSize: file.size,
          context: "workspace" as const,
        },
      );
      if (!preRes.data?.success || !preRes.data?.data) {
        throw new Error(preRes.data?.message || "Failed to get upload URL");
      }

      const { uploadUrl } = preRes.data.data;
      setProgress(30);

      const xhr = new XMLHttpRequest();
      await new Promise<void>((resolve, reject) => {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(30 + (e.loaded / e.total) * 70);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error("Upload to storage failed"));
        };
        xhr.onerror = () => reject(new Error("Upload network error"));
        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader(
          "Content-Type",
          file.type || "application/octet-stream",
        );
        xhr.send(file);
      });

      setProgress(100);
      toast.success("File uploaded to workspace successfully!");
      setFile(null);
      setOpen(false);
      onUploadComplete();
    } catch (err: unknown) {
      logger.error({ err }, "[WorkspaceUpload]");
      if (axios.isAxiosError(err)) {
        const axiosError = err as AxiosError<ApiResponse>;
        toast.error(
          axiosError.response?.data?.message ||
            "An error occurred during upload",
        );
      } else {
        const message =
          err instanceof Error
            ? err.message
            : "An error occurred during upload";
        toast.error(message);
      }
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!uploading) setOpen(o);
      }}
    >
      <DialogTrigger
        render={
          <Button
            disabled={disabled}
            className="h-9 gap-2 rounded-[10px] bg-zinc-100 px-3.5 text-[13px] font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            <Upload className="h-4 w-4" />
            Upload files
          </Button>
        }
      />
      <DialogContent className="border-zinc-800 bg-[#141418] text-zinc-50 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload to General Drive</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-3">
          <FileUploader
            file={file}
            onFileChange={setFile}
            disabled={uploading}
            progress={progress}
            maxSizeMb={5}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={uploading}
              className="text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={uploading || !file}
              className="bg-zinc-100 font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              {uploading ? "Uploading…" : "Upload"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
