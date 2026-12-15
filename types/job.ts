export type JobStatus =
  | "pending"
  | "queued"
  | "starting"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export type JobType =
  | "Video Encoding"
  | "3D Rendering"
  | "Video Rendering"
  | "video-encoding"
  | "3d-rendering"
  | (string & {});

export interface JobStages {
  queue: number;
  validation: number;
  gpu: number;
  render: number;
  packaging: number;
}

export interface Job {
  id: number;
  email: string;
  jobName: string;
  jobType: JobType;
  fileSize: number;
  status: JobStatus;
  progress: number;
  stages: JobStages;
  inputUrl: string;
  outputUrl: string | null;
  createdAt: string;
  completedAt: string | null;
  updatedAt: string;
  downloadedAt: string | null;
  fileName?: string;
  fileKey?: string;
  resultUrl?: string | null;
  resultSize?: number | null;
  params?: Record<string, unknown> | null;
  computeMode?: "gpu" | "cpu" | null;
  effectiveRatePaise?: number | null;
  computeStartedAt?: string | null;
  accumulatedComputeSeconds?: number;
  cancelledAt?: string | null;
  errorMessage?: string | null;
  durationSec?: number | null;
}
