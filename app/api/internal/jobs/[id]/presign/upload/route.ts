import { NextResponse } from "next/server";
import { getResultUploadUrl, getFinalUrl } from "@/lib/supabase";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import { verifyHostTokenWithNonce } from "@/lib/jwt";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { randomUUID } from "crypto";

const MAX_RESULTS_BYTES =
  (Number(process.env.MAX_RESULTS_MB) || 50) * 1024 * 1024;

const UploadSchema = z.object({
  fileName: z.string().min(1),
  fileSize: z.number().int().positive().max(MAX_RESULTS_BYTES),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (
    !(await verifyHostTokenWithNonce(
      req,
      "/api/internal/jobs/:id/presign/upload",
    ))
  ) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const parsed = UploadSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        fail("Invalid payload", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { fileName, fileSize } = parsed.data;

    const [job] = await db
      .select({ email: jobs.email, status: jobs.status })
      .from(jobs)
      .where(and(eq(jobs.id, jobId), eq(jobs.status, "processing")))
      .limit(1);

    if (!job) {
      return NextResponse.json(fail("Job not active for upload", 404), {
        status: 404,
      });
    }

    const rawExt =
      fileName
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "") ?? "";
    const ext = rawExt.slice(0, 8) || "bin";
    const key = `results/${job.email}/${jobId}/${randomUUID()}.${ext}`;

    // Single-statement atomic quota reservation compatible with Neon HTTP (F4)
    const reservation = await db.execute<{ results_used_bytes: number }>(sql`
      INSERT INTO storage_usage (email, uploads_used_bytes, results_used_bytes, general_used_bytes)
      VALUES (${job.email}, 0, ${fileSize}, 0)
      ON CONFLICT (email) DO UPDATE
        SET results_used_bytes = COALESCE(storage_usage.results_used_bytes, 0) + EXCLUDED.results_used_bytes
        WHERE COALESCE(storage_usage.results_used_bytes, 0) + EXCLUDED.results_used_bytes <= ${MAX_RESULTS_BYTES}
      RETURNING results_used_bytes;
    `);

    if (reservation.rows.length === 0) {
      return NextResponse.json(
        fail("Results storage quota exceeded (50MB)", 413),
        { status: 413 },
      );
    }

    const signedUrl = await getResultUploadUrl(key);
    const finalUrl = getFinalUrl(key, "results");

    await db
      .update(jobs)
      .set({ outputUrl: finalUrl, updatedAt: new Date() })
      .where(eq(jobs.id, jobId));

    return NextResponse.json(
      ok({ signedUrl, outputUrl: finalUrl, key }, "Upload URL ready", 200),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/presign/upload]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

