import { z } from "zod";

const maxJobBytes = (Number(process.env.MAX_STORAGE_MB) || 36) * 1024 * 1024;
const maxWorkspaceBytes = 5 * 1024 * 1024;

export const extensionMap: Record<string, string[]> = {
  "video-rendering": [".mp4", ".avi", ".mov", ".mkv"],
  "video-upscaling": [".mp4", ".avi", ".mov", ".mkv"],
  "video-encoding": [".mp4", ".avi", ".mov", ".mkv"],
  "ai-training": [".csv", ".json", ".txt", ".zip", ".tar.gz", ".py", ".ipynb"],
  "ai-fine-tuning": [".csv", ".json", ".txt", ".zip", ".tar.gz", ".py", ".ipynb"],
  "ai-inference": [".csv", ".json", ".txt", ".zip", ".tar.gz", ".py", ".ipynb"],
  "data-processing": [".csv", ".json", ".txt", ".zip", ".tar.gz", ".py", ".ipynb"],
  "3d-rendering": [".blend", ".fbx", ".obj"],
};

export const JobPresignRequestSchema = z
  .object({
    fileName: z.string().min(1, "File name is required"),
    fileSize: z
      .number()
      .int("File size must be an integer")
      .positive("File size must be positive")
      .max(
        maxJobBytes,
        `File exceeds ${process.env.MAX_STORAGE_MB ?? 36}MB limit`,
      ),
    jobType: z.string().min(1, "Job type is required"),
    context: z.literal("job").default("job"),
  })
  .superRefine((data, ctx) => {
    const normalizedType = data.jobType.toLowerCase().replace(/\s+/g, "-");
    const allowedExts = extensionMap[normalizedType];

    if (!allowedExts) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsupported job type: ${data.jobType}`,
        path: ["jobType"],
      });
      return;
    }

    const isValidExt = allowedExts.some((ext) =>
      data.fileName.toLowerCase().endsWith(ext),
    );
    if (!isValidExt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid file extension for ${data.jobType}. Expected one of: ${allowedExts.join(", ")}`,
        path: ["fileName"],
      });
    }
  });

export const WorkspacePresignRequestSchema = z.object({
  fileName: z.string().min(1, "File name is required"),
  fileSize: z
    .number()
    .int("File size must be an integer")
    .positive("File size must be positive")
    .max(maxWorkspaceBytes, "File exceeds 5MB workspace limit"),
  context: z.literal("workspace").default("workspace"),
});

export const PresignRequestSchema = z.discriminatedUnion("context", [
  JobPresignRequestSchema,
  WorkspacePresignRequestSchema,
]);

export const SubmitJobSchema = z
  .object({
    jobName: z.string().min(1).max(100),
    jobType: z.string().min(1),
    fileKey: z.string().min(1),
    fileName: z.string().min(1),
    fileSize: z.number().int().positive(),
  })
  .superRefine((data, ctx) => {
    const normalizedType = data.jobType.toLowerCase().replace(/\s+/g, "-");
    const allowedExts = extensionMap[normalizedType];

    if (!allowedExts) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsupported job type: ${data.jobType}`,
        path: ["jobType"],
      });
      return;
    }

    const isValidExt = allowedExts.some((ext) =>
      data.fileName.toLowerCase().endsWith(ext),
    );
    if (!isValidExt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid file extension for ${data.jobType}. Expected one of: ${allowedExts.join(", ")}`,
        path: ["fileName"],
      });
    }
  });

export type JobPresignInput = z.infer<typeof JobPresignRequestSchema>;
export type WorkspacePresignInput = z.infer<
  typeof WorkspacePresignRequestSchema
>;
export type PresignRequestInput = z.infer<typeof PresignRequestSchema>;
export type SubmitJobInput = z.infer<typeof SubmitJobSchema>;
