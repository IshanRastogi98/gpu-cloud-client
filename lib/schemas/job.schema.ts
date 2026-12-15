import { z } from "zod";
import {
  DEFAULT_MAX_INPUT_MB,
  JOB_CATALOG,
  getEnabledJobSpec,
  getMaxInputBytes,
  normalizeJobType,
} from "@/lib/job-catalog";

export const extensionMap: Record<string, string[]> = Object.fromEntries(
  Object.values(JOB_CATALOG)
    .filter((entry) => entry.enabled)
    .map((entry) => [entry.id, [...entry.allowedExtensions]]),
);

const maxWorkspaceBytes = 5 * 1024 * 1024;

function validateJobTypeAndExtension(
  jobType: string,
  fileName: string,
  ctx: z.RefinementCtx,
): void {
  const spec = getEnabledJobSpec(jobType);
  if (!spec) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Unsupported or disabled job type: ${jobType}`,
      path: ["jobType"],
    });
    return;
  }

  const isValidExt = spec.allowedExtensions.some((ext) =>
    fileName.toLowerCase().endsWith(ext),
  );
  if (!isValidExt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid file extension for ${spec.id}. Expected one of: ${spec.allowedExtensions.join(", ")}`,
      path: ["fileName"],
    });
  }
}

export const JobPresignRequestSchema = z
  .object({
    fileName: z.string().min(1, "File name is required"),
    fileSize: z
      .number()
      .int("File size must be an integer")
      .positive("File size must be positive")
      .max(
        getMaxInputBytes(),
        `File exceeds ${process.env.MAX_STORAGE_MB ?? DEFAULT_MAX_INPUT_MB}MB limit`,
      ),
    jobType: z.string().min(1, "Job type is required"),
    context: z.literal("job").default("job"),
  })
  .superRefine((data, ctx) => {
    validateJobTypeAndExtension(data.jobType, data.fileName, ctx);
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
    fileSize: z
      .number()
      .int()
      .positive()
      .max(
        getMaxInputBytes(),
        `File exceeds ${process.env.MAX_STORAGE_MB ?? DEFAULT_MAX_INPUT_MB}MB limit`,
      ),
    params: z.record(z.string(), z.unknown()).optional(),
  })
  .superRefine((data, ctx) => {
    validateJobTypeAndExtension(data.jobType, data.fileName, ctx);
    const spec = getEnabledJobSpec(data.jobType);
    if (!spec) return;

    const parsedParams = spec.paramsSchema.safeParse(data.params ?? {});
    if (!parsedParams.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          parsedParams.error.issues[0]?.message ??
          `Invalid parameters for ${normalizeJobType(data.jobType)}`,
        path: ["params"],
      });
    }
  });

export type JobPresignInput = z.infer<typeof JobPresignRequestSchema>;
export type WorkspacePresignInput = z.infer<
  typeof WorkspacePresignRequestSchema
>;
export type PresignRequestInput = z.infer<typeof PresignRequestSchema>;
export type SubmitJobInput = z.infer<typeof SubmitJobSchema>;
