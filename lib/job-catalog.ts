import { z } from "zod";

// 50 MiB aligns with Supabase Storage single-object upload limit
export const DEFAULT_MAX_INPUT_MB = 50;
export const DEFAULT_MAX_OUTPUT_MB = 50;

export function getMaxInputBytes(): number {
  return (Number(process.env.MAX_STORAGE_MB) || DEFAULT_MAX_INPUT_MB) * 1024 * 1024;
}

export function getMaxOutputBytes(): number {
  return (Number(process.env.MAX_RESULTS_MB) || DEFAULT_MAX_OUTPUT_MB) * 1024 * 1024;
}

export function getCpuDiscountPct(): number {
  const raw = process.env.CPU_JOB_DISCOUNT_PCT;
  if (raw === undefined || raw === "") return 35;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 30 || parsed > 40) {
    throw new Error(
      `Invalid CPU_JOB_DISCOUNT_PCT=${raw}; must be an integer between 30 and 40`,
    );
  }
  return parsed;
}

export function computeEffectiveRatePaise(
  hourlyRatePaise: number,
  computeMode: "gpu" | "cpu",
): number {
  if (computeMode === "gpu") return hourlyRatePaise;
  const discountPct = getCpuDiscountPct();
  return Math.round((hourlyRatePaise * (100 - discountPct)) / 100);
}

export const VideoEncodingParamsSchema = z
  .object({
    resolution: z.enum(["original", "1080p", "720p", "480p"]).default("original"),
    preset: z.enum(["fast", "medium"]).default("fast"),
    fps: z.enum(["original", "30", "60"]).default("original"),
  })
  .strict();

export const ThreeDRenderingParamsSchema = z
  .object({
    frame: z.number().int().min(1).max(10000).default(1),
  })
  .strict();

export type VideoEncodingParams = z.infer<typeof VideoEncodingParamsSchema>;
export type ThreeDRenderingParams = z.infer<typeof ThreeDRenderingParamsSchema>;

export interface JobCatalogEntry {
  id: "video-encoding" | "3d-rendering";
  label: string;
  enabled: boolean;
  allowedExtensions: readonly string[];
  outputExtension: ".mp4" | ".png";
  outputMime: "video/mp4" | "image/png";
  maxRuntimeMinutes: number;
  gpuEligible: boolean;
  paramsSchema: z.ZodTypeAny;
}

export const JOB_CATALOG: Record<string, JobCatalogEntry> = {
  "video-encoding": {
    id: "video-encoding",
    label: "Video Encoding",
    enabled: true,
    allowedExtensions: [".mp4", ".mov", ".mkv", ".avi"],
    outputExtension: ".mp4",
    outputMime: "video/mp4",
    maxRuntimeMinutes: 30,
    gpuEligible: true,
    paramsSchema: VideoEncodingParamsSchema,
  },
  "3d-rendering": {
    id: "3d-rendering",
    label: "3D Rendering (Blender)",
    enabled: true,
    allowedExtensions: [".blend"],
    outputExtension: ".png",
    outputMime: "image/png",
    maxRuntimeMinutes: 60,
    gpuEligible: true,
    paramsSchema: ThreeDRenderingParamsSchema,
  },
};

export const ENABLED_JOB_TYPES = Object.values(JOB_CATALOG)
  .filter((entry) => entry.enabled)
  .map((entry) => entry.id);

export function normalizeJobType(jobType: string): string {
  return jobType.trim().toLowerCase().replace(/\s+/g, "-");
}

export function getEnabledJobSpec(jobType: string): JobCatalogEntry | null {
  const normalized = normalizeJobType(jobType);
  const spec = JOB_CATALOG[normalized];
  if (!spec || !spec.enabled) return null;
  return spec;
}

