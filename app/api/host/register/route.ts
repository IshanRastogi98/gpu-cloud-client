import { logger } from '@/lib/logger'
import { db }        from '@/lib/db'
import { hostNodes }  from '@/drizzle/schema'
import { eq }         from 'drizzle-orm'
import { ok, fail }   from '@/types/api'
import { z }          from 'zod'

const Schema = z.object({
  tunnelUrl: z.string().url(),
  gpuName:   z.string().optional(),
  vramMb:    z.number().int().optional(),
  cores:     z.number().int().optional()
})

export async function POST(req: Request) {
  const authHeader = req.headers.get('authorization') ?? ''
  if (authHeader !== `Bearer ${process.env.AGENT_SECRET}`) {
    return Response.json(fail('Unauthorized', 401), { status: 401 })
  }

  try {
    const parsed = Schema.safeParse(await req.json())
    if (!parsed.success) return Response.json(fail('Invalid payload', 400), { status: 400 })

    const { tunnelUrl, gpuName, vramMb, cores } = parsed.data

    // Mark all existing nodes offline first, then upsert this one
    await db.update(hostNodes).set({ status: 'offline' })
    await db.insert(hostNodes)
      .values({ tunnelUrl, gpuName, vramMb, cores, status: 'online', lastSeen: new Date() })

    return Response.json(ok(null, 'Host registered'), { status: 200 })
  } catch (err) {
    logger.error({ err: err }, '[host/register]')
    return Response.json(fail('Internal server error', 500), { status: 500 })
  }
}
