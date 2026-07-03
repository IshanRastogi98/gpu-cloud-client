import { z } from 'zod'

export const UploadStorageSchema = z.object({
  fileName: z.string().min(1),
  fileSize: z.number().positive()
})

export type UploadStorageInput = z.infer<typeof UploadStorageSchema>
