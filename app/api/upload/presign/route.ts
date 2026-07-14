import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { storageUsage } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { PresignRequestSchema } from "@/lib/schemas/job.schema";
import { getJobUploadUrl, getWorkspaceUploadUrl } from "@/lib/supabase";
import { ok, fail } from "@/types/api";
import { randomUUID } from "crypto";

const MAX_BYTES = (Number(process.env.MAX_STORAGE_MB) || 36) * 1024 * 1024;

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const parsed = PresignRequestSchema.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json(
      fail("Validation failed", 400, parsed.error.issues[0]?.message),
      { status: 400 },
    );
  }

  const email = session.user.email;
  const { context, fileName, fileSize } = parsed.data;

  try {
    const ext = fileName.split(".").pop() ?? "bin";

    const usageRows = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, email))
      .limit(1);
    const usage = usageRows[0] || {
      uploadsUsedBytes: 0,
      resultsUsedBytes: 0,
      generalUsedBytes: 0,
    };

    // ── Workspace upload → gpucloud-general (public), tracking quota ─────────
    if (context === "workspace") {
      const currentGeneralBytes = usage.generalUsedBytes ?? 0;
      const MAX_GENERAL_BYTES = 5 * 1024 * 1024;

      if (currentGeneralBytes + fileSize > MAX_GENERAL_BYTES) {
        return Response.json(fail(`Storage limit reached (5MB)`, 413), {
          status: 413,
        });
      }

      const fileKey = `workspace/${email}/${randomUUID()}.${ext}`;
      const uploadUrl = await getWorkspaceUploadUrl(fileKey);

      await db
        .insert(storageUsage)
        .values({ email, generalUsedBytes: currentGeneralBytes + fileSize })
        .onConflictDoUpdate({
          target: storageUsage.email,
          set: { generalUsedBytes: currentGeneralBytes + fileSize },
        });

      return Response.json(ok({ uploadUrl, fileKey }, "Presigned URL ready"), {
        status: 200,
      });
    }

    // ── Job upload → gpucloud-uploads (private), quota enforced ──────────────
    const { jobType } = parsed.data; // only present when context === 'job'
    const currentUploadsBytes = usage.uploadsUsedBytes ?? 0;

    if (currentUploadsBytes + fileSize > MAX_BYTES) {
      return Response.json(
        fail(
          `Storage limit reached (${process.env.MAX_STORAGE_MB ?? 36}MB)`,
          413,
        ),
        { status: 413 },
      );
    }

    const fileKey = `uploads/${email}/${jobType.replace(/\s/g, "-")}/${randomUUID()}.${ext}`;
    const uploadUrl = await getJobUploadUrl(fileKey);

    // Pre-increment usage (decremented when job completes/fails and input is deleted)
    await db
      .insert(storageUsage)
      .values({ email, uploadsUsedBytes: currentUploadsBytes + fileSize })
      .onConflictDoUpdate({
        target: storageUsage.email,
        set: { uploadsUsedBytes: currentUploadsBytes + fileSize },
      });

    logger.info(
      { email, fileKey, fileSize, jobType, uploadUrl },
      "[upload/presign] signed URL issued",
    );
    return Response.json(ok({ uploadUrl, fileKey }, "Presigned URL ready"), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[upload/presign]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
