import { logger } from "@/lib/logger";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { sendWarningEmail } from "@/lib/mailer";
import axios from "axios";
import { getOnlineHostUrl } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  logger.info("[cron/reaper] Starting automated sweep of interactive instances...");

  try {
    const activeContainers = await db
      .select({
        id: containers.id,
        email: containers.email,
        containerId: containers.containerId,
        startedAt: containers.startedAt,
        warningSent: containers.warningSent,
      })
      .from(containers)
      .where(eq(containers.status, "running"));

    const now = new Date();
    const hostUrl = await getOnlineHostUrl();

    for (const c of activeContainers) {
      if (!c.startedAt) continue;

      const elapsedMs = now.getTime() - c.startedAt.getTime();
      const elapsedHours = elapsedMs / (1000 * 60 * 60);

      // 1. 2-Hour Warning Email
      if (elapsedHours >= 2 && elapsedHours < 4 && !c.warningSent) {
        logger.info({ containerId: c.containerId, email: c.email }, "[cron/reaper] Sending 2-hour warning email");
        
        const [u] = await db.select({ name: users.name }).from(users).where(eq(users.email, c.email)).limit(1);
        
        await sendWarningEmail(
          c.email,
          u?.name || "Developer",
          c.containerId ? `gpu-node-${c.containerId.substring(0, 8)}` : `Instance #${c.id}`,
          2
        );

        await db.update(containers).set({ warningSent: true }).where(eq(containers.id, c.id));
      }

      // 2. 4-Hour Hard Timeout Enforcement
      if (elapsedHours >= 4) {
        logger.info({ containerId: c.containerId, email: c.email }, "[cron/reaper] Hard 4-hour limit reached. Terminating.");
        
        if (hostUrl) {
          try {
            if (c.containerId) {
              const token = mintScopedToken(c.containerId, "stop", 60);
              await axios.post(`${hostUrl}/containers/${c.containerId}/stop`, {}, {
                headers: { Authorization: `Bearer ${token}` }
              });
            }
          } catch (err) {
            logger.error({ err, containerId: c.containerId }, "[cron/reaper] Host API failed to stop, but marking as stopped in DB.");
          }
        } else {
          logger.warn({ containerId: c.containerId }, "[cron/reaper] No host online to stop physical container, but marking stopped in DB.");
        }

        const stoppedAt = new Date();
        await db.update(containers)
          .set({ status: 'stopped', stoppedAt })
          .where(eq(containers.id, c.id));
          
        const minutes = Math.max(1, Math.ceil((stoppedAt.getTime() - c.startedAt.getTime()) / 60000));
        
        const [u] = await db.select({ usedComputeMinutes: users.usedComputeMinutes }).from(users).where(eq(users.email, c.email)).limit(1);
        await db.update(users)
          .set({ usedComputeMinutes: (u?.usedComputeMinutes || 0) + minutes })
          .where(eq(users.email, c.email));
      }
    }

    return new Response("Reaper sweep complete", { status: 200 });
  } catch (error) {
    logger.error({ error }, "[cron/reaper] Failed to execute reaper sweep");
    return new Response("Internal Server Error", { status: 500 });
  }
}
