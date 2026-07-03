import { logger } from '@/lib/logger'
import { auth }                from '@/app/api/auth/[...nextauth]/route'
import { db }                  from '@/lib/db'
import { storageUsage }        from '@/drizzle/schema'
import { eq }                  from 'drizzle-orm'
import { PresignRequestSchema } from '@/lib/schemas/job.schema'
import { getPresignedUploadUrl } from '@/lib/supabase'
import { ok, fail }            from '@/types/api'
import { randomUUID }          from 'crypto'

const MAX_BYTES = (Number(process.env.MAX_STORAGE_MB) || 256) * 1024 * 1024

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.email) return Response.json(fail('Unauthorized', 401), { status: 401 })

  const parsed = PresignRequestSchema.safeParse(await req.json())
  if (!parsed.success) {
    return Response.json(
      fail('Validation failed', 400, parsed.error.issues[0]?.message),
      { status: 400 }
    )
  }

  const { fileName, fileSize, jobType } = parsed.data
  const email = session.user.email

  try {
    // Check current storage usage
    const usageRows = await db.select().from(storageUsage).where(eq(storageUsage.email, email)).limit(1)
    const currentBytes = usageRows[0]?.usedBytes ?? 0

    if (currentBytes + fileSize > MAX_BYTES) {
      return Response.json(
        fail(`Storage limit reached (${process.env.MAX_STORAGE_MB ?? 256}MB)`, 413),
        { status: 413 }
      )
    }

    const ext     = fileName.split('.').pop() ?? 'bin'
    const fileKey = `uploads/${email}/${jobType.replace(/\s/g, '-')}/${randomUUID()}.${ext}`
    const uploadUrl = await getPresignedUploadUrl(fileKey)

    // Pre-increment usage (actual R2 storage; decremented if job is deleted)
    await db.insert(storageUsage)
      .values({ email, usedBytes: currentBytes + fileSize })
      .onConflictDoUpdate({
        target: storageUsage.email,
        set:    { usedBytes: currentBytes + fileSize }
      })

    return Response.json(ok({ uploadUrl, fileKey }, 'Presigned URL ready'), { status: 200 })
  } catch (err) {
    logger.error({ err: err }, '[upload/presign]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
