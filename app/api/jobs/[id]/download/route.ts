import { logger } from '@/lib/logger'
import { auth }   from '@/app/api/auth/[...nextauth]/route'
import { db }      from '@/lib/db'
import { jobs }    from '@/drizzle/schema'
import { eq, and } from 'drizzle-orm'
import { ok, fail } from '@/types/api'
import { getPresignedDownloadUrl } from '@/lib/supabase'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user?.email) return Response.json(fail('Unauthorized', 401), { status: 401 })

  const { id } = await params
  const jobId  = Number(id)
  if (isNaN(jobId)) return Response.json(fail('Invalid job ID', 400), { status: 400 })

  try {
    const rows = await db.select().from(jobs)
      .where(and(eq(jobs.id, jobId), eq(jobs.email, session.user.email)))
      .limit(1)

    const job = rows[0]
    if (!job || job.status !== 'completed' || !job.outputUrl) {
      return Response.json(fail('Output not available', 404), { status: 404 })
    }

    // Extract key from stored Supabase URL
    const bucketPrefix = `${process.env.SUPABASE_URL}/storage/v1/object/public/${process.env.SUPABASE_BUCKET}/`
    const key = job.outputUrl.replace(bucketPrefix, '')
    const downloadUrl = await getPresignedDownloadUrl(key)

    return Response.json(ok({ downloadUrl }, 'Download URL generated'), { status: 200 })
  } catch (err) {
    logger.error({ err }, '[jobs/[id]/download]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
