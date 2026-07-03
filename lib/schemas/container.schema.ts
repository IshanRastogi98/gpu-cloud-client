import { z } from 'zod'
import { GPU_NAMES } from '@/lib/gpu-catalog'

export const LaunchSchema = z.object({
  gpu: z.string().refine(
    (v) => GPU_NAMES.includes(v),
    { message: 'Invalid GPU selection' }
  )
})

export type LaunchInput = z.infer<typeof LaunchSchema>
