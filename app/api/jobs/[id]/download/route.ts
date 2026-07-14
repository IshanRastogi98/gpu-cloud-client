import { logger } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, and } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import {
  getResultDownloadUrl,
  extractKeyFromUrl,
  RESULTS_BUCKET,
  deleteFile,
} from "@/lib/supabase";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { id } = await params;
  const jobId = Number(id);
  if (isNaN(jobId))
    return Response.json(fail("Invalid job ID", 400), { status: 400 });

  try {
    const rows = await db
      .select()
      .from(jobs)
      .where(and(eq(jobs.id, jobId), eq(jobs.email, session.user.email)))
      .limit(1);

    const job = rows[0];
    if (!job || job.status !== "completed" || !job.outputUrl) {
      return Response.json(fail("Output not available", 404), { status: 404 });
    }

    const key = extractKeyFromUrl(job.outputUrl, "results");
    let downloadUrl = "";
    try {
      downloadUrl = await getResultDownloadUrl(key);
    } catch (error) {
      logger.error(
        {
          err,
        },
        "[jobs/[id]/download] failed to get download URL",
      );
      return Response.json(fail("The file does not exists", 404), {
        status: 404,
      });
    }

    // 1. Mark as downloaded in DB
    await db
      .update(jobs)
      .set({ downloadedAt: new Date() })
      .where(eq(jobs.id, jobId));

    logger.info(
      { jobId, key },
      "[jobs/[id]/download] signed download URL issued",
    );
    return Response.json(ok({ downloadUrl }, "Download URL generated"), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        path:
          typeof req !== "undefined"
            ? req.url
            : typeof request !== "undefined"
              ? request.url
              : undefined,
        method:
          typeof req !== "undefined"
            ? req.method
            : typeof request !== "undefined"
              ? request.method
              : undefined,
        error_kind: err instanceof Error ? err.name : undefined,
        error_message: err instanceof Error ? err.message : String(err),
        error_stack: err instanceof Error ? err.stack : undefined,
      },
      "[jobs/[id]/download]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
