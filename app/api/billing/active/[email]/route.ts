import { logger } from '@/lib/logger'
import { auth }       from '@/app/api/auth/[...nextauth]/route'
import { db }          from '@/lib/db'
import { containers }  from '@/drizzle/schema'
import { eq, and }     from 'drizzle-orm'
import { ok, fail }    from '@/types/api'
import type { ActiveBilling } from '@/types/billing'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ email: string }> }
) {
  const session = await auth()
  if (!session?.user?.email) return Response.json(fail('Unauthorized', 401), { status: 401 })

  const { email } = await params
  if (session.user.email !== decodeURIComponent(email)) {
    return Response.json(fail('Forbidden', 403), { status: 403 })
  }

  try {
    const rows = await db.select().from(containers).where(
      and(eq(containers.email, decodeURIComponent(email)), eq(containers.status, 'running'))
    )

    const data: ActiveBilling[] = rows.map(r => ({
      container: r.containerName,
      gpu:       r.gpu        ?? '',
      hours:     r.totalHours ?? 0,
      rate:      r.hourlyRate ?? 0,
      bill:      r.totalBill  ?? 0,
      status:    r.status     ?? 'running'
    }))

    return Response.json(ok(data, 'Active billing fetched'), { status: 200 })
  } catch (err) {
    logger.error({ err: err }, '[billing/active]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
