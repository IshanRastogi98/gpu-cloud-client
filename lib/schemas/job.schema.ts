import { z } from 'zod'

// Read limit at schema evaluation time — allows env override without code change
const maxBytes = (Number(process.env.MAX_STORAGE_MB) || 256) * 1024 * 1024

export const PresignRequestSchema = z.object({
  fileName: z.string().min(1, 'File name is required'),
  fileSize: z.number()
    .positive('File size must be positive')
    .max(maxBytes, `File exceeds ${process.env.MAX_STORAGE_MB ?? 256}MB limit`),
  jobType:  z.string().min(1, 'Job type is required')
})

export const SubmitJobSchema = z.object({
  jobName:  z.string().min(1).max(100),
  jobType:  z.string().min(1),
  fileKey:  z.string().min(1),  // R2 object key set after upload
  fileName: z.string().min(1),
  fileSize: z.number().positive()
})

export type PresignRequestInput = z.infer<typeof PresignRequestSchema>
export type SubmitJobInput      = z.infer<typeof SubmitJobSchema>
