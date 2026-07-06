export type JobStatus =
  | "queued"
  | "starting"
  | "processing"
  | "completed"
  | "failed";

export type JobType =
  | "Video Rendering"
  | "Video Upscaling"
  | "Video Encoding"
  | "AI Training"
  | "AI Fine-Tuning"
  | "AI Inference"
  | "Stable Diffusion"
  | "LoRA Training"
  | "Image Upscaling"
  | "Blender Render"
  | "Animation Render"
  | "Data Processing"
  | "Python Script"
  | "Jupyter Notebook"
  | (string & {}); // allow arbitrary strings while keeping autocomplete for known types

export interface JobStages {
  queue: number; // 0-100
  validation: number;
  gpu: number;
  render: number;
  packaging: number;
}

export interface Job {
  id: number;
  email: string;
  jobName: string;
  fileSize: number;
  jobType: JobType;
  status: JobStatus;
  progress: number;
  stages: JobStages;
  inputUrl: string;
  outputUrl: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  downloadedAt?: string | null;
}
