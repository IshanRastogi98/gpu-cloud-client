import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { storageUsage, uploadGrants } from "@/drizzle/schema";
import { getUserByEmail } from "@/lib/user";
import { sql } from "drizzle-orm";
import { PresignRequestSchema } from "@/lib/schemas/job.schema";
import { DEFAULT_MAX_INPUT_MB, getMaxInputBytes } from "@/lib/job-catalog";
import { getJobUploadUrl, getWorkspaceUploadUrl } from "@/lib/supabase";
import { ok, fail } from "@/types/api";
import { randomUUID } from "crypto";

const MAX_BYTES = getMaxInputBytes();
const MAX_GENERAL_BYTES = 5 * 1024 * 1024;
const GRANT_TTL_MS = 60 * 60 * 1000;

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = PresignRequestSchema.safeParse(body);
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

    const { fileName, fileSize, context } = parsed.data;
    const rawExt =
      fileName
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "") ?? "";
    const ext = rawExt.slice(0, 8) || "bin";

    if (context === "workspace") {
      if (fileSize > MAX_GENERAL_BYTES) {
        return NextResponse.json(fail("Storage limit reached (5MB)", 413), {
          status: 413,
        });
      }

      const reserved = await db.execute<{ general_used_bytes: number }>(sql`
        INSERT INTO storage_usage (email, uploads_used_bytes, results_used_bytes, general_used_bytes)
        VALUES (${email}, 0, 0, ${fileSize})
        ON CONFLICT (email) DO UPDATE
          SET general_used_bytes = COALESCE(storage_usage.general_used_bytes, 0) + EXCLUDED.general_used_bytes
          WHERE COALESCE(storage_usage.general_used_bytes, 0) + EXCLUDED.general_used_bytes <= ${MAX_GENERAL_BYTES}
        RETURNING general_used_bytes;
      `);

      if (reserved.rows.length === 0) {
        return NextResponse.json(fail("Storage limit reached (5MB)", 413), {
          status: 413,
        });
      }

      const fileKey = `workspace/${userId}/${randomUUID()}.${ext}`;
      try {
        const uploadUrl = await getWorkspaceUploadUrl(fileKey);
        return NextResponse.json(
          ok({ uploadUrl, fileKey }, "Presigned URL ready"),
          { status: 200 },
        );
      } catch (err) {
        await db
          .update(storageUsage)
          .set({
            generalUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.generalUsedBytes}, 0) - ${fileSize})`,
          })
          .where(sql`${storageUsage.email} = ${email}`)
          .catch(() => {});
        throw err;
      }
    }

    if (fileSize > MAX_BYTES) {
      return NextResponse.json(
        fail(
          `Storage limit reached (${process.env.MAX_STORAGE_MB ?? DEFAULT_MAX_INPUT_MB}MB)`,
          413,
        ),
        { status: 413 },
      );
    }

    const reserved = await db.execute<{ uploads_used_bytes: number }>(sql`
      INSERT INTO storage_usage (email, uploads_used_bytes, results_used_bytes, general_used_bytes)
      VALUES (${email}, ${fileSize}, 0, 0)
      ON CONFLICT (email) DO UPDATE
        SET uploads_used_bytes = COALESCE(storage_usage.uploads_used_bytes, 0) + EXCLUDED.uploads_used_bytes
        WHERE COALESCE(storage_usage.uploads_used_bytes, 0) + EXCLUDED.uploads_used_bytes <= ${MAX_BYTES}
      RETURNING uploads_used_bytes;
    `);

    if (reserved.rows.length === 0) {
      return NextResponse.json(
        fail(
          `Storage limit reached (${process.env.MAX_STORAGE_MB ?? DEFAULT_MAX_INPUT_MB}MB)`,
          413,
        ),
        { status: 413 },
      );
    }

    const safeJobType = parsed.data.jobType
      .trim()
      .replace(/\s+/g, "-")
      .replace(/[^A-Za-z0-9-]/g, "");
    const fileKey = `uploads/${userId}/${safeJobType}/${randomUUID()}.${ext}`;
    const expiresAt = new Date(Date.now() + GRANT_TTL_MS);

    try {
      await db.insert(uploadGrants).values({
        userId,
        email,
        fileKey,
        claimedSizeBytes: fileSize,
        expiresAt,
      });

      const uploadUrl = await getJobUploadUrl(fileKey);
      logger.info(
        { email, fileKey, fileSize, jobType: parsed.data.jobType },
        "[upload/presign] signed URL issued",
      );
      return NextResponse.json(
        ok({ uploadUrl, fileKey }, "Presigned URL ready"),
        { status: 200 },
      );
    } catch (err) {
      await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) - ${fileSize})`,
        })
        .where(sql`${storageUsage.email} = ${email}`)
        .catch(() => {});
      await db
        .delete(uploadGrants)
        .where(sql`${uploadGrants.fileKey} = ${fileKey}`)
        .catch(() => {});
      throw err;
    }
  } catch (err) {
    logger.error(formatApiError(req, err), "[upload/presign]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
