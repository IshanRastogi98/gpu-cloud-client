"use client";

import { logger } from "@/lib/logger";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { FileUploader } from "./FileUploader";
import type { JobType } from "@/types/job";
import { extensionMap } from "@/lib/schemas/job.schema";

const MAX_STORAGE_MB = parseInt(
  process.env.NEXT_PUBLIC_MAX_JOB_SIZE || "36",
  10,
);

export function SubmitJobForm({
  onJobSubmitted,
}: {
  onJobSubmitted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [jobName, setJobName] = useState("");
  const [jobType, setJobType] = useState<JobType>("Video Rendering");
  const [file, setFile] = useState<File | null>(null);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const normalizedType = jobType.toLowerCase().replace(/\s+/g, '-');
  const allowedExts = extensionMap[normalizedType];

  const handleSubmit = async () => {
    if (!jobName.trim()) return toast.error("Job name is required");
    if (!file) return toast.error("A file is required");
    if (file.size > MAX_STORAGE_MB * 1024 * 1024) {
      return toast.error(`File exceeds maximum size of ${MAX_STORAGE_MB}MB`);
    }

    setUploading(true);
    setProgress(10);

    try {
      // 1. Get Presigned URL
      logger.info(
        { fileName: file.name, fileSize: file.size },
        "[SubmitJobForm.testFile]",
      );
      const preRes = await axios.post<
        ApiResponse<{ uploadUrl: string; fileKey: string }>
      >("/api/upload/presign", {
        fileName: file.name,
        fileSize: file.size,
        jobType, // the selected job type (blender_render, etc.)
        context: "job" as const,
      });

      if (!preRes.data?.success || !preRes.data?.data)
        throw new Error(preRes.data?.message || "Failed to get upload URL");

      const { uploadUrl, fileKey } = preRes.data.data;

      setProgress(30);

      // 2. Upload directly to R2
      const xhr = new XMLHttpRequest();
      await new Promise<void>((resolve, reject) => {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const p = (e.loaded / e.total) * 60; // remaining 30-90%
            setProgress(30 + p);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error("Upload to R2 failed"));
        };
        xhr.onerror = () => reject(new Error("Upload network error"));
        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader(
          "Content-Type",
          file.type || "application/octet-stream",
        );
        xhr.send(file);
      });

      setProgress(90);

      // 3. Submit Job
      const subRes = await axios.post<ApiResponse>("/api/jobs/submit", {
        jobName,
        jobType,
        fileKey,
        fileSize: file.size,
        fileName: file.name,
      });

      if (!subRes.data?.success)
        throw new Error(subRes.data?.message || "Failed to submit job");

      setProgress(100);
      toast.success("Job submitted successfully!");

      // Reset form
      setJobName("");
      setFile(null);
      setJobType("Video Rendering");
      setOpen(false);
      onJobSubmitted();
    } catch (err: any) {
      logger.error({ err: err }, "[SubmitJobForm]");
      if (axios.isAxiosError(err)) {
        const axiosError = err as AxiosError<ApiResponse>;
        toast.error(
          axiosError.response?.data?.message ||
            "An error occurred during submission",
        );
      } else {
        toast.error(err.message || "An error occurred during submission");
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
          <Button className="bg-violet-600 hover:bg-violet-500 text-white gap-2">
            <Plus className="w-4 h-4" />
            Submit Job
          </Button>
        }
      />
      <DialogContent className="bg-[#12121a] border-white/10 text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Submit New Job</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-white/70">
              Job Name
            </label>
            <Input
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder="e.g., Night City Render"
              className="bg-white/5 border-white/10 text-white"
              disabled={uploading}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-white/70">
              Job Type
            </label>
            <Select
              value={jobType}
              onValueChange={(v) => setJobType(v as JobType)}
              disabled={uploading}
            >
              <SelectTrigger className="bg-white/5 border-white/10 text-white">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent className="bg-[#1a1a24] border-white/10 text-white">
                <SelectItem value="Video Rendering">Video Rendering</SelectItem>
                <SelectItem value="Video Upscaling">Video Upscaling</SelectItem>
                <SelectItem value="Video Encoding">Video Encoding</SelectItem>
                <SelectItem value="AI Training">AI Training</SelectItem>
                <SelectItem value="AI Fine-Tuning">AI Fine-Tuning</SelectItem>
                <SelectItem value="AI Inference">AI Inference</SelectItem>
                <SelectItem value="Data Processing">Data Processing</SelectItem>
                <SelectItem value="3D Rendering">3D Rendering</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 pt-2">
            <label className="text-sm font-medium text-white/70">
              Input File
            </label>
            <FileUploader
              file={file}
              onFileChange={setFile}
              disabled={uploading}
              progress={progress}
              maxSizeMb={MAX_STORAGE_MB}
              allowedExts={allowedExts}
            />
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={uploading}
              className="text-white/70 hover:bg-white/5 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={uploading || !file || !jobName}
              className="bg-violet-600 hover:bg-violet-500 text-white"
            >
              {uploading ? "Uploading..." : "Submit"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
