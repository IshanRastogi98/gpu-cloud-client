import { logger } from '@/lib/logger'
import { auth }   from '@/app/api/auth/[...nextauth]/route'
import { db }      from '@/lib/db'
import { jobs }    from '@/drizzle/schema'
import { eq, and } from 'drizzle-orm'
import { ok, fail } from '@/types/api'

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session?.user?.email) return Response.json(fail('Unauthorized', 401), { status: 401 })

  const { id } = await params
  const jobId  = Number(id)
  if (isNaN(jobId)) return Response.json(fail('Invalid job ID', 400), { status: 400 })

  try {
    // Ensure user owns this job before deleting
    const deleted = await db.delete(jobs)
      .where(and(eq(jobs.id, jobId), eq(jobs.email, session.user.email)))
      .returning()

    if (!deleted.length) return Response.json(fail('Job not found', 404), { status: 404 })

    return Response.json(ok(null, 'Job deleted'), { status: 200 })
  } catch (err) {
    logger.error({ err }, '[jobs/[id] DELETE]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
