import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage, uploadGrants } from "@/drizzle/schema";
import { SubmitJobSchema } from "@/lib/schemas/job.schema";
import { getEnabledJobSpec, getMaxInputBytes } from "@/lib/job-catalog";
import { ok, fail } from "@/types/api";
import { deleteFile, getFinalUrl, getObjectInfo } from "@/lib/supabase";
import { getUserByEmail } from "@/lib/user";
import { and, eq, gt, isNull, sql } from "drizzle-orm";

const MAX_BYTES = getMaxInputBytes();

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const parsed = SubmitJobSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const email = session.user.email.toLowerCase().trim();
    const dbUser = session.user.id ? null : await getUserByEmail(email);
    const userId = session.user.id || dbUser?.id;
    if (!userId) {
      return NextResponse.json(fail("User not found", 404), { status: 404 });
    }

    const { jobName, jobType, fileKey, fileName, params } = parsed.data;
    const spec = getEnabledJobSpec(jobType);
    if (!spec) {
      return NextResponse.json(
        fail(`Unsupported or disabled job type: ${jobType}`, 400),
        { status: 400 },
      );
    }
    const normalizedParams = spec.paramsSchema.parse(params ?? {});

    // Dual-accept caller-bound prefix during 30-day transition from email-keyed paths (F13)
    const prefixes = [
      `uploads/${userId}/`,
      `uploads/${email}/`,
      `uploads/${encodeURIComponent(email)}/`,
    ];
    const prefixGroup = prefixes.map(escapeRegex).join("|");
    const validKeyRegex = new RegExp(
      `^(?:${prefixGroup})[A-Za-z0-9-]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.[a-z0-9]{1,8}$`,
    );

    if (!validKeyRegex.test(fileKey)) {
      return NextResponse.json(
        fail("Forbidden: invalid or cross-tenant storage key", 403),
        { status: 403 },
      );
    }

    // Atomically consume single-use upload grant before checking storage (F6)
    const claimedGrants = await db
      .update(uploadGrants)
      .set({ consumedAt: new Date() })
      .where(
        and(
          eq(uploadGrants.fileKey, fileKey),
          eq(uploadGrants.userId, userId),
          isNull(uploadGrants.consumedAt),
          gt(uploadGrants.expiresAt, new Date()),
        ),
      )
      .returning();

    if (claimedGrants.length === 0) {
      return NextResponse.json(
        fail("File key already used, unauthorized, or expired", 400),
        { status: 400 },
      );
    }

    const grant = claimedGrants[0];
    const objectInfo = await getObjectInfo("uploads", fileKey);
    if (!objectInfo) {
      // Release grant so client can retry submit once upload finishes
      await db
        .update(uploadGrants)
        .set({ consumedAt: null })
        .where(eq(uploadGrants.id, grant.id));
      return NextResponse.json(
        fail("Uploaded object not found in storage", 400),
        { status: 400 },
      );
    }

    const verifiedSize = objectInfo.size;
    if (verifiedSize <= 0 || verifiedSize > MAX_BYTES) {
      await deleteFile("uploads", fileKey).catch(() => {});
      await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) - ${grant.claimedSizeBytes})`,
        })
        .where(eq(storageUsage.email, email));
      return NextResponse.json(
        fail("Uploaded file exceeds permitted size bounds", 413),
        { status: 413 },
      );
    }

    const sizeDelta = verifiedSize - grant.claimedSizeBytes;
    if (sizeDelta !== 0) {
      const reconciled = await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) + ${sizeDelta})`,
        })
        .where(
          and(
            eq(storageUsage.email, email),
            sql`COALESCE(${storageUsage.uploadsUsedBytes}, 0) + ${sizeDelta} <= ${MAX_BYTES}`,
          ),
        )
        .returning({ email: storageUsage.email });

      if (reconciled.length === 0) {
        await deleteFile("uploads", fileKey).catch(() => {});
        await db
          .update(storageUsage)
          .set({
            uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) - ${grant.claimedSizeBytes})`,
          })
          .where(eq(storageUsage.email, email));
        return NextResponse.json(
          fail("Verified upload exceeds storage quota", 413),
          { status: 413 },
        );
      }
    }

    await db
      .update(uploadGrants)
      .set({ verifiedSizeBytes: verifiedSize })
      .where(eq(uploadGrants.id, grant.id));

    const inputUrl = getFinalUrl(fileKey, "uploads");

    try {
      const rows = await db
        .insert(jobs)
        .values({
          email,
          jobName,
          jobType: spec.id,
          params: normalizedParams,
          fileSize: verifiedSize,
          inputUrl,
          status: "queued",
        })
        .returning();

      return NextResponse.json(
        ok({ jobId: rows[0].id, fileName, fileSize: verifiedSize }, "Job queued", 201),
        { status: 201 },
      );
    } catch (insertErr: unknown) {
      // Rollback reserved upload quota cleanly so failed inserts never leak storage_usage
      await deleteFile("uploads", fileKey).catch(() => {});
      await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) - ${verifiedSize})`,
        })
        .where(eq(storageUsage.email, email))
        .catch(() => {});

      const pgErr = insertErr as { cause?: { code?: string } };
      if (pgErr.cause?.code === "23505") {
        return NextResponse.json(
          fail("An active job already exists for this file", 409),
          { status: 409 },
        );
      }
      throw insertErr;
    }
  } catch (err) {
    logger.error(formatApiError(req, err), "[jobs/submit]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
