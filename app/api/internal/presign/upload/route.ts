import { NextResponse } from "next/server";
import { getResultUploadUrl } from "@/lib/supabase";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import z from "zod";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

const ResultUploadSchema = z.object({
  jobId: z.number().positive(),
  fileSize: z.number().positive(),
  fileName: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    // 1. Auth check
    const authHeader = req.headers.get("Authorization");
    const expectedAuth = `Bearer ${process.env.AGENT_SECRET}`;
    if (!authHeader || authHeader !== expectedAuth) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    // 2. Parse data from body
    const body = await req.json();
    const parsed = ResultUploadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(fail("Invalid request", 400), {
        status: 400,
      });
    }
    const { jobId, fileSize, fileName } = parsed.data;
    // 3. check if upload is allowed or not
    const jobRow = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);
    if (jobRow.length === 0) {
      return NextResponse.json(fail("Job not found", 404), {
        status: 404,
      });
    }
    const job = jobRow[0];
    const email = job.email;

    const ext = fileName.split(".").pop() ?? "bin";

    const key = `${email}/${jobId}/${randomUUID()}.${ext}`;
    const userStorageRow = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, email))
      .limit(1);
    const currentUploadsBytes = userStorageRow[0].resultsUsedBytes ?? 0;
    const MAX_RESULTS_BYTES =
      (Number(process.env.MAX_RESULTS_MB) || 50) * 1024 * 1024;
    if (currentUploadsBytes + fileSize > MAX_RESULTS_BYTES) {
      return NextResponse.json(
        fail(
          `Storage limit reached (${process.env.MAX_RESULTS_MB || 50}MB)`,
          413,
        ),
        {
          status: 413,
        },
      );
    }

    // 3. Generate presigned URL
    const signedUrl = await getResultUploadUrl(key);

    // Pre-increment usage
    await db
      .insert(storageUsage)
      .values({ email, resultsUsedBytes: currentUploadsBytes + fileSize })
      .onConflictDoUpdate({
        target: storageUsage.email,
        set: { resultsUsedBytes: currentUploadsBytes + fileSize },
      });

    logger.info(
      { email, key, fileSize, signedUrl },
      "[upload/presign] signed URL issued",
    );

    return NextResponse.json(
      ok({ signedUrl, key }, "Generated upload URL successfully", 201),
      { status: 201 },
    );
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[internal/presign/upload GET]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
