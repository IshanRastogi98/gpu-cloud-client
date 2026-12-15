import { NextResponse } from "next/server";
import { getJobDownloadUrl } from "@/lib/supabase";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import { verifyHostToken } from "@/lib/jwt";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, and, inArray } from "drizzle-orm";
import { extractKeyFromUrl } from "@/lib/storage-shared";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!verifyHostToken(req, "/api/internal/jobs/:id/presign/download")) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const leaseToken =
      req.headers.get("x-lease-token") ??
      new URL(req.url).searchParams.get("leaseToken");

    const [job] = await db
      .select({
        inputUrl: jobs.inputUrl,
        status: jobs.status,
        leaseToken: jobs.leaseToken,
      })
      .from(jobs)
      .where(
        and(
          eq(jobs.id, jobId),
          inArray(jobs.status, ["starting", "processing"]),
        ),
      )
      .limit(1);

    if (!job || !job.inputUrl) {
      return NextResponse.json(
        fail("Job not eligible for download presign", 404),
        { status: 404 },
      );
    }

    if (job.leaseToken !== null && job.leaseToken !== leaseToken) {
      return NextResponse.json(
        fail("Lease expired or reclaimed", 409),
        { status: 409 },
      );
    }

    const key = extractKeyFromUrl(job.inputUrl);
    const signedUrl = await getJobDownloadUrl(key);

    return NextResponse.json(ok({ signedUrl }, "Download URL ready", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/presign/download]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
