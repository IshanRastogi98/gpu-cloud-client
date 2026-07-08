import { logger } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, inArray } from "drizzle-orm";
import axios from "axios";
import { getOnlineHostUrl } from "@/lib/host-proxy";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) return Response.json(fail("Unauthorized", 401), { status: 401 });
  
  try {
    const userResult = await db.select().from(users).where(eq(users.email, session.user.email)).limit(1);
    if (!userResult.length) return Response.json(fail("User not found", 404), { status: 404 });
    
    // Check 960 minute cap (Sub-Plan 3 rule)
    if ((userResult[0].usedComputeMinutes || 0) >= 960) {
      return Response.json(fail("Free tier limit (960 minutes) exceeded", 403), { status: 403 });
    }

    // Concurrency Guard
    const active = await db
      .select()
      .from(containers)
      .where(
        inArray(containers.status, ['booting', 'running'])
      );
      
    const userActive = active.filter(c => c.email === session?.user?.email);
    if (userActive.length > 0) {
      return Response.json(fail("You already have an active or booting container", 409), { status: 409 });
    }

    // Insert locking row
    const [row] = await db
      .insert(containers)
      .values({ email: session.user.email, status: "booting" })
      .returning();

    // Call Host API
    const hostUrl = await getOnlineHostUrl();
    if (!hostUrl) {
      // Rollback the booting lock
      await db.delete(containers).where(eq(containers.id, row.id));
      return Response.json(fail("No GPU host online", 503), { status: 503 });
    }
    
    try {
      const response = await axios.post(`${hostUrl}/containers/launch`, {
        userEmail: session.user.email
      }, {
        headers: { Authorization: `Bearer ${process.env.AGENT_SECRET}` },
        timeout: 20000 // 20s to allow docker pull if needed
      });
      
      const { containerId, tunnelUrl } = response.data.data;
      
      // Update DB to running
      await db.update(containers)
        .set({ containerId, tunnelUrl, status: 'running' })
        .where(eq(containers.id, row.id));
        
      return Response.json(ok({ containerId, tunnelUrl }, "Container launched successfully", 201), { status: 201 });
    } catch (err: any) {
      logger.error({ err }, "[containers/launch] Host API failed");
      
      // Rollback DB
      await db.update(containers)
        .set({ status: 'failed' })
        .where(eq(containers.id, row.id));
        
      return Response.json(fail("Failed to launch container on host", 502), { status: 502 });
    }
  } catch (err) {
    logger.error({ err }, "[containers/launch]");
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
