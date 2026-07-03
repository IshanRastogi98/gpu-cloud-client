import { logger }                from '@/lib/logger'
import { auth }                  from '@/app/api/auth/[...nextauth]/route'
import { db }                    from '@/lib/db'
import { jobs }                  from '@/drizzle/schema'
import { eq, and }               from 'drizzle-orm'
import { ok, fail }              from '@/types/api'
import { getResultDownloadUrl, extractKeyFromUrl, RESULTS_BUCKET, deleteFile } from '@/lib/supabase'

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

    const key         = extractKeyFromUrl(job.outputUrl, RESULTS_BUCKET)
    const downloadUrl = await getResultDownloadUrl(key)

    // 1. Mark as downloaded in DB
    await db.update(jobs)
      .set({ downloadedAt: new Date() })
      .where(eq(jobs.id, jobId))

    // 2. Delete result file from Supabase immediately (signed URL will still work for 1 hour)
    try {
      const fileName = key.split('/').pop() || '';
      let fileSize = 0;
      const { supabase } = await import('@/lib/supabase');
      const { data: objects } = await supabase.storage
        .from(RESULTS_BUCKET)
        .list(`results/${session.user.email}`, { search: fileName });
      
      const fileObj = objects?.find((o) => o.name === fileName);
      fileSize = fileObj?.metadata?.size ?? 0;

      await deleteFile('results', key)
      logger.info({ jobId, key }, '[jobs/[id]/download] result file cleaned up')

      if (fileSize > 0) {
        const { storageUsage } = await import('@/drizzle/schema');
        const { sql } = await import('drizzle-orm');
        await db.update(storageUsage)
          .set({ resultsUsedBytes: sql`GREATEST(0, ${storageUsage.resultsUsedBytes} - ${fileSize})` })
          .where(eq(storageUsage.email, session.user.email));
      }
    } catch (cleanupErr) {
      logger.error({ err: cleanupErr, jobId }, '[jobs/[id]/download] result cleanup failed (non-fatal)')
    }

    logger.info({ jobId, key }, '[jobs/[id]/download] signed download URL issued')
    return Response.json(ok({ downloadUrl }, 'Download URL generated'), { status: 200 })
  } catch (err) {
    logger.error({ err }, '[jobs/[id]/download]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
