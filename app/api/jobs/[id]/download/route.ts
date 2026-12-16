import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, and } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { getResultDownloadUrl, extractKeyFromUrl } from "@/lib/supabase";
import { normalizeEmail } from "@/lib/user";

export async function GET(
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
    const email = normalizeEmail(session.user.email);
    const rows = await db
      .select()
      .from(jobs)
      .where(and(eq(jobs.id, jobId), eq(jobs.email, email)))
      .limit(1);

    const job = rows[0];
    if (!job || job.status !== "completed" || !job.outputUrl) {
      return NextResponse.json(fail("Output not available", 404), {
        status: 404,
      });
    }

    const key = extractKeyFromUrl(job.outputUrl);
    let downloadUrl = "";
    try {
      downloadUrl = await getResultDownloadUrl(key);
    } catch (err) {
      logger.error(
        formatApiError(req, err),
        "[jobs/[id]/download] failed to get download URL",
      );
      return NextResponse.json(fail("The file does not exist", 404), {
        status: 404,
      });
    }

    await db
      .update(jobs)
      .set({ downloadedAt: new Date() })
      .where(eq(jobs.id, jobId));

    logger.info(
      { jobId, key },
      "[jobs/[id]/download] signed download URL issued",
    );
    return NextResponse.json(ok({ downloadUrl }, "Download URL generated"), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/[id]/download]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
