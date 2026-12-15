import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { ok, fail } from "@/types/api";
import { verifyHostToken, verifyHostTokenWithNonce } from "@/lib/jwt";
import { z } from "zod";

const ProgressSchema = z
  .object({
    leaseToken: z.string().min(1).optional(),
    status: z.enum(["starting", "processing"]).optional(),
    queue_progress: z.number().int().min(0).max(100).optional(),
    validation_progress: z.number().int().min(0).max(100).optional(),
    gpu_progress: z.number().int().min(0).max(100).optional(),
    render_progress: z.number().int().min(0).max(100).optional(),
    packaging_progress: z.number().int().min(0).max(100).optional(),
    progress: z.number().int().min(0).max(100).optional(),
  })
  .strict();

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!verifyHostToken(req, "/api/internal/jobs/:id/progress")) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const [job] = await db
      .select({ status: jobs.status })
      .from(jobs)
      .where(eq(jobs.id, jobId))
      .limit(1);

    if (!job) {
      return NextResponse.json(fail("Job not found", 404), { status: 404 });
    }

    return NextResponse.json(ok({ status: job.status }, "Job status fetched"), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/progress GET]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await verifyHostTokenWithNonce(req, "/api/internal/jobs/:id/progress"))) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const jobId = parseInt(id, 10);
    if (isNaN(jobId)) {
      return NextResponse.json(fail("Invalid job ID", 400), { status: 400 });
    }

    const rawBody = (await req.json()) as Record<string, unknown>;
    if ("output_url" in rawBody || "outputUrl" in rawBody) {
      return NextResponse.json(
        fail("Forbidden: outputUrl cannot be modified via progress", 403),
        { status: 403 },
      );
    }
    if (rawBody.status === "completed") {
      return NextResponse.json(
        fail("Forbidden: job completion must go through /complete", 400),
        { status: 400 },
      );
    }

    const parsed = ProgressSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const data = parsed.data;
    const now = new Date();
    const updatePayload: Partial<typeof jobs.$inferInsert> = {
      updatedAt: now,
      lastHeartbeatAt: now,
      leaseExpiresAt: new Date(now.getTime() + 5 * 60 * 1000),
    };
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.queue_progress !== undefined) {
      updatePayload.queueProgress = data.queue_progress;
    }
    if (data.validation_progress !== undefined) {
      updatePayload.validationProgress = data.validation_progress;
    }
    if (data.gpu_progress !== undefined) {
      updatePayload.gpuProgress = data.gpu_progress;
    }
    if (data.render_progress !== undefined) {
      updatePayload.renderProgress = data.render_progress;
    }
    if (data.packaging_progress !== undefined) {
      updatePayload.packagingProgress = data.packaging_progress;
    }
    if (data.progress !== undefined) updatePayload.progress = data.progress;

    // Enforce state transition table — only active jobs may report progress (F5)
    const allowedFromStatuses =
      data.status === "starting"
        ? ["queued", "starting"]
        : ["starting", "processing"];

    const leaseCondition = data.leaseToken
      ? eq(jobs.leaseToken, data.leaseToken)
      : isNull(jobs.leaseToken);

    const updated = await db
      .update(jobs)
      .set(updatePayload)
      .where(
        and(
          eq(jobs.id, jobId),
          inArray(jobs.status, allowedFromStatuses),
          or(leaseCondition, isNull(jobs.leaseToken)),
        ),
      )
      .returning({ id: jobs.id, status: jobs.status });

    if (updated.length === 0) {
      const [existing] = await db
        .select({ status: jobs.status })
        .from(jobs)
        .where(eq(jobs.id, jobId))
        .limit(1);

      if (!existing) {
        return NextResponse.json(fail("Job not found", 404), { status: 404 });
      }
      return NextResponse.json(
        {
          ...fail(`Invalid state transition or lease mismatch from '${existing.status}'`, 409),
          data: { cancelled: existing.status === "cancelled" },
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      ok({ status: updated[0].status }, "Progress updated", 200),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/jobs/progress POST]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

