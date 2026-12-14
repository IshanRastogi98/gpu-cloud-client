import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, sql } from "drizzle-orm";
import {
  deleteFile,
  getObjectInfo,
} from "@/lib/supabase";
import { extractKeyFromUrl } from "@/lib/storage-shared";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  const { id } = await params;
  const jobId = Number(id);
  if (isNaN(jobId)) {
    return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
  }

  try {
    const rows = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!rows.length) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
    }

    const job = rows[0];
    if (job.email !== session.user.email.toLowerCase().trim()) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    if (job.status === "completed") {
      return NextResponse.json(fail("Job already completed", 400), {
        status: 400,
      });
    }

    // Cannot retry if input was already purged on completion/failure (F6)
    if (job.inputDeletedAt !== null || !job.inputUrl) {
      return NextResponse.json(
        fail("Job input has already been deleted; please re-upload and submit a new job", 400),
        { status: 400 },
      );
    }

    const inputKey = extractKeyFromUrl(job.inputUrl);
    const inputInfo = await getObjectInfo("uploads", inputKey);
    if (!inputInfo) {
      return NextResponse.json(
        fail("Job input file is missing from storage; please re-upload", 400),
        { status: 400 },
      );
    }

    if (job.status === "failed") {
      if (job.outputUrl && job.outputUrl.length > 0) {
        try {
          const outKey = extractKeyFromUrl(job.outputUrl);
          const outInfo = await getObjectInfo("results", outKey);
          await deleteFile("results", outKey);

          if (outInfo && outInfo.size > 0) {
            await db
              .update(storageUsage)
              .set({
                resultsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.resultsUsedBytes}, 0) - ${outInfo.size})`,
              })
              .where(eq(storageUsage.email, job.email));
          }
        } catch (cleanupErr) {
          logger.error(formatApiError(req, cleanupErr), "[jobs/retry cleanup]");
        }
      }

      await db
        .update(jobs)
        .set({
          status: "queued",
          outputUrl: null,
          progress: 0,
          updatedAt: new Date(),
          queueProgress: 0,
          validationProgress: 0,
          gpuProgress: 0,
          renderProgress: 0,
          packagingProgress: 0,
        })
        .where(eq(jobs.id, jobId));
    }

    return NextResponse.json(ok({ jobId: job.id }, "Job queued", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/retry]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
