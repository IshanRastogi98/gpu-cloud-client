"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { logger } from "@/lib/logger";
import type { ApiResponse } from "@/types/api";
import type { JobType } from "@/types/job";
import { extensionMap } from "@/lib/schemas/job.schema";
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
import { FileUploader } from "./FileUploader";

const MAX_STORAGE_MB = parseInt(
  process.env.NEXT_PUBLIC_MAX_JOB_SIZE || "50",
  10,
);

type Resolution = "original" | "1080p" | "720p" | "480p";
type Preset = "fast" | "medium";
type Fps = "original" | "30" | "60";

export function SubmitJobForm({
  onJobSubmitted,
}: {
  onJobSubmitted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [jobName, setJobName] = useState("");
  const [jobType, setJobType] = useState<JobType>("Video Encoding");
  const [file, setFile] = useState<File | null>(null);

  // Phase 3 job-specific parameters
  const [resolution, setResolution] = useState<Resolution>("original");
  const [preset, setPreset] = useState<Preset>("fast");
  const [fps, setFps] = useState<Fps>("original");
  const [frame, setFrame] = useState<string>("1");

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const normalizedType = jobType.toLowerCase().replace(/\s+/g, "-");
  const allowedExts = extensionMap[normalizedType];

  const handleSubmit = async () => {
    if (!jobName.trim()) return toast.error("Job name is required");
    if (!file) return toast.error("A file is required");
    if (file.size > MAX_STORAGE_MB * 1024 * 1024) {
      return toast.error(`File exceeds maximum size of ${MAX_STORAGE_MB}MB`);
    }

    let params: Record<string, unknown>;
    if (normalizedType === "video-encoding") {
      params = { resolution, preset, fps };
    } else {
      const parsedFrame = Number(frame);
      if (
        !Number.isInteger(parsedFrame) ||
        parsedFrame < 1 ||
        parsedFrame > 10000
      ) {
        return toast.error("Frame must be an integer between 1 and 10000");
      }
      params = { frame: parsedFrame };
    }

    setUploading(true);
    setProgress(10);

    try {
      const preRes = await axios.post<
        ApiResponse<{ uploadUrl: string; fileKey: string }>
      >("/api/upload/presign", {
        fileName: file.name,
        fileSize: file.size,
        jobType,
        context: "job" as const,
      });

      if (!preRes.data?.success || !preRes.data?.data) {
        throw new Error(preRes.data?.message || "Failed to get upload URL");
      }

      const { uploadUrl, fileKey } = preRes.data.data;
      setProgress(30);

      const xhr = new XMLHttpRequest();
      await new Promise<void>((resolve, reject) => {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            setProgress(30 + (e.loaded / e.total) * 60);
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

      setProgress(90);

      const subRes = await axios.post<ApiResponse>("/api/jobs/submit", {
        jobName: jobName.trim(),
        jobType,
        fileKey,
        fileSize: file.size,
        fileName: file.name,
        params,
      });

      if (!subRes.data?.success) {
        throw new Error(subRes.data?.message || "Failed to submit job");
      }

      setProgress(100);
      toast.success("Job submitted successfully!");

      setJobName("");
      setFile(null);
      setJobType("Video Encoding");
      setResolution("original");
      setPreset("fast");
      setFps("original");
      setFrame("1");
      setOpen(false);
      onJobSubmitted();
    } catch (err: unknown) {
      logger.error({ err }, "[SubmitJobForm]");
      if (axios.isAxiosError(err)) {
        toast.error(
          err.response?.data?.message || "An error occurred during submission",
        );
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : "An error occurred during submission";
        toast.error(msg);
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
          <Button className="h-9 gap-2 rounded-[10px] bg-zinc-100 px-3.5 text-[13px] font-semibold text-zinc-950 hover:bg-zinc-200">
            <Plus className="h-4 w-4" />
            Submit Job
          </Button>
        }
      />
      <DialogContent className="w-[calc(100%-2rem)] overflow-hidden border-zinc-800 bg-[#141418] text-zinc-50 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Submit New Job</DialogTitle>
        </DialogHeader>

        <div className="min-w-0 w-full space-y-4 py-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400">
              Job Name
            </label>
            <Input
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              placeholder="e.g., Night City Render"
              className="border-zinc-800 bg-[#0c0c0e] text-zinc-100"
              disabled={uploading}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-400">
              Job Type
            </label>
            <Select
              value={jobType}
              onValueChange={(v) => {
                setJobType(v as JobType);
                setFile(null);
              }}
              disabled={uploading}
            >
              <SelectTrigger className="border-zinc-800 bg-[#0c0c0e] text-zinc-100">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent className="border-zinc-800 bg-[#141418] text-zinc-100">
                <SelectItem value="Video Encoding">Video Encoding</SelectItem>
                <SelectItem value="3D Rendering">
                  3D Rendering (Blender)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {normalizedType === "video-encoding" ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="min-w-0 space-y-1">
                <label className="text-[11px] font-medium text-zinc-400">
                  Resolution
                </label>
                <Select
                  value={resolution}
                  onValueChange={(v) => setResolution(v as Resolution)}
                  disabled={uploading}
                >
                  <SelectTrigger className="h-8 w-full border-zinc-800 bg-[#0c0c0e] text-xs text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-zinc-800 bg-[#141418] text-zinc-100">
                    <SelectItem value="original">Original</SelectItem>
                    <SelectItem value="1080p">1080p</SelectItem>
                    <SelectItem value="720p">720p</SelectItem>
                    <SelectItem value="480p">480p</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1">
                <label className="text-[11px] font-medium text-zinc-400">
                  Preset
                </label>
                <Select
                  value={preset}
                  onValueChange={(v) => setPreset(v as Preset)}
                  disabled={uploading}
                >
                  <SelectTrigger className="h-8 w-full border-zinc-800 bg-[#0c0c0e] text-xs text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-zinc-800 bg-[#141418] text-zinc-100">
                    <SelectItem value="fast">Fast</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1">
                <label className="text-[11px] font-medium text-zinc-400">
                  FPS
                </label>
                <Select
                  value={fps}
                  onValueChange={(v) => setFps(v as Fps)}
                  disabled={uploading}
                >
                  <SelectTrigger className="h-8 w-full border-zinc-800 bg-[#0c0c0e] text-xs text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-zinc-800 bg-[#141418] text-zinc-100">
                    <SelectItem value="original">Original</SelectItem>
                    <SelectItem value="30">30</SelectItem>
                    <SelectItem value="60">60</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-400">
                Render Frame (1 – 10000)
              </label>
              <Input
                type="number"
                min={1}
                max={10000}
                value={frame}
                onChange={(e) => setFrame(e.target.value)}
                disabled={uploading}
                className="border-zinc-800 bg-[#0c0c0e] text-zinc-100"
              />
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <label className="text-xs font-medium text-zinc-400">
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

          <div className="flex justify-end gap-2.5 pt-3">
            <Button
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={uploading}
              className="text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={uploading || !file || !jobName.trim()}
              className="bg-zinc-100 font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              {uploading ? "Uploading…" : "Submit"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
