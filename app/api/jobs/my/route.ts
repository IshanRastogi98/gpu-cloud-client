import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { normalizeEmail } from "@/lib/user";
import type { Job } from "@/types/job";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  const email = normalizeEmail(session.user.email);

  try {
    const rows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.email, email))
      .orderBy(desc(jobs.createdAt));

    const data: Job[] = rows.map((r) => ({
      id: r.id,
      email: r.email,
      jobName: r.jobName ?? "",
      jobType: (r.jobType ?? "Video Rendering") as Job["jobType"],
      fileSize: r.fileSize ?? 0,
      status: (r.status ?? "queued") as Job["status"],
      progress: r.progress ?? 0,
      stages: {
        queue: r.queueProgress ?? 0,
        validation: r.validationProgress ?? 0,
        gpu: r.gpuProgress ?? 0,
        render: r.renderProgress ?? 0,
        packaging: r.packagingProgress ?? 0,
      },
      inputUrl: r.inputUrl ?? "",
      outputUrl: r.outputUrl ?? null,
      createdAt: r.createdAt?.toISOString() ?? "",
      completedAt: r.completedAt?.toISOString() ?? null,
      updatedAt: r.updatedAt?.toISOString() ?? "",
      downloadedAt: r.downloadedAt?.toISOString() ?? null,
    }));

    return NextResponse.json(ok(data, "Jobs fetched"), { status: 200 });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/my]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

