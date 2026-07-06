import { z } from 'zod'

// Read limit at schema evaluation time — allows env override without code change
const maxJobBytes       = (Number(process.env.MAX_STORAGE_MB) || 36) * 1024 * 1024
const maxWorkspaceBytes = 5 * 1024 * 1024 // 5MB — matches gpucloud-general bucket limit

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

/** Used by SubmitJobForm — files go to gpucloud-uploads (private) */
export const JobPresignRequestSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  fileSize: z.number()
    .positive('File size must be positive')
    .max(maxJobBytes, `File exceeds ${process.env.MAX_STORAGE_MB ?? 36}MB limit`),
  jobType:  z.string().min(1, 'Job type is required'),
  context:  z.literal('job').default('job')
}).superRefine((data, ctx) => {
  const normalizedType = data.jobType.toLowerCase().replace(/\s+/g, '-');
  const allowedExts = extensionMap[normalizedType];
  
  if (!allowedExts) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Unsupported job type: ${data.jobType}`,
      path: ['jobType']
    });
    return;
  }
  
  const isValidExt = allowedExts.some(ext => data.fileName.toLowerCase().endsWith(ext));
  if (!isValidExt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid file extension for ${data.jobType}. Expected one of: ${allowedExts.join(', ')}`,
      path: ['fileName']
    });
  }
});

/** Used by WorkspaceUpload — files go to gpucloud-general (public) */
export const WorkspacePresignRequestSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  fileSize: z.number()
    .positive('File size must be positive')
    .max(maxWorkspaceBytes, 'File exceeds 5MB workspace limit'),
  context:  z.literal('workspace').default('workspace')
})

/** Union schema used in the presign route — routes based on context field */
export const PresignRequestSchema = z.discriminatedUnion('context', [
  JobPresignRequestSchema,
  WorkspacePresignRequestSchema,
])

export const SubmitJobSchema = z.object({
  jobName:  z.string().min(1).max(100),
  jobType:  z.string().min(1),
  fileKey:  z.string().min(1),  // Supabase object key set after upload
  fileName: z.string().min(1),
  fileSize: z.number().positive()
}).superRefine((data, ctx) => {
  const normalizedType = data.jobType.toLowerCase().replace(/\s+/g, '-');
  const allowedExts = extensionMap[normalizedType];
  
  if (!allowedExts) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Unsupported job type: ${data.jobType}`,
      path: ['jobType']
    });
    return;
  }
  
  const isValidExt = allowedExts.some(ext => data.fileName.toLowerCase().endsWith(ext));
  if (!isValidExt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid file extension for ${data.jobType}. Expected one of: ${allowedExts.join(', ')}`,
      path: ['fileName']
    });
  }
});

export type JobPresignInput       = z.infer<typeof JobPresignRequestSchema>
export type WorkspacePresignInput = z.infer<typeof WorkspacePresignRequestSchema>
export type PresignRequestInput   = z.infer<typeof PresignRequestSchema>
export type SubmitJobInput        = z.infer<typeof SubmitJobSchema>
