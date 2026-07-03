import { logger } from '@/lib/logger'
import { auth }             from '@/app/api/auth/[...nextauth]/route'
import { db }               from '@/lib/db'
import { containerHistory } from '@/drizzle/schema'
import { eq }               from 'drizzle-orm'
import { ok, fail }         from '@/types/api'
import type { BillingHistory } from '@/types/billing'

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
    const rows = await db.select().from(containerHistory)
      .where(eq(containerHistory.email, decodeURIComponent(email)))

    const data: BillingHistory[] = rows.map(r => ({
      id:        r.id,
      container: r.containerName ?? '',
      gpu:       r.gpu           ?? '',
      hours:     r.totalHours    ?? 0,
      bill:      r.totalBill     ?? 0,
      deletedAt: r.deletedAt?.toISOString() ?? ''
    }))

    return Response.json(ok(data, 'History fetched'), { status: 200 })
  } catch (err) {
    logger.error({ err: err }, '[billing/history]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
