import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import {
  supabase,
  UPLOADS_BUCKET,
  RESULTS_BUCKET,
  GENERAL_BUCKET,
  deleteFile,
} from "@/lib/supabase";
import { ok, fail } from "@/types/api";
import { jobs, storageUsage } from "@/drizzle/schema";
import { and, eq, like, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getUserByEmail } from "@/lib/user";

function getOwnedBucketKind(
  fileKey: string,
  email: string,
  userId?: string,
): "uploads" | "results" | "general" | null {
  if (fileKey.includes("..")) return null;
  if (
    fileKey.startsWith(`uploads/${email}/`) ||
    (userId && fileKey.startsWith(`uploads/${userId}/`))
  ) {
    return "uploads";
  }
  if (
    fileKey.startsWith(`workspace/${email}/`) ||
    (userId && fileKey.startsWith(`workspace/${userId}/`))
  ) {
    return "general";
  }
  if (
    fileKey.startsWith(`results/${email}/`) ||
    fileKey.startsWith(`${email}/`) ||
    (userId && fileKey.startsWith(`results/${userId}/`))
  ) {
    return "results";
  }
  return null;
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  const email = session.user.email.toLowerCase().trim();
  const userId = session.user.id || (await getUserByEmail(email))?.id;
  const { key } = await params;
  const fileKey = key.join("/");

  const bucketKind = getOwnedBucketKind(fileKey, email, userId);
  if (!bucketKind) {
    return NextResponse.json(fail("Forbidden", 403), { status: 403 });
  }

  try {
    const blockingJob = await db.query.jobs.findFirst({
      where: and(
        eq(jobs.email, email),
        ne(jobs.status, "completed"),
        like(jobs.inputUrl, `%${fileKey}`),
      ),
    });
    if (blockingJob) {
      return NextResponse.json(
        fail("Cannot delete file: in use by an active job", 409),
        { status: 409 },
      );
    }

    const fileName = key[key.length - 1];
    const folder = key.slice(0, -1).join("/");
    const bucketName =
      bucketKind === "uploads"
        ? UPLOADS_BUCKET
        : bucketKind === "results"
          ? RESULTS_BUCKET
          : GENERAL_BUCKET;

    const { data: objects } = await supabase.storage
      .from(bucketName)
      .list(folder, { search: fileName });

    const fileObj = objects?.find((o) => o.name === fileName);
    const fileSize = fileObj?.metadata?.size ?? 0;

    await deleteFile(bucketKind, fileKey);

    if (fileSize > 0) {
      const updateField =
        bucketKind === "uploads"
          ? {
              uploadsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.uploadsUsedBytes}, 0) - ${fileSize})`,
            }
          : bucketKind === "results"
            ? {
                resultsUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.resultsUsedBytes}, 0) - ${fileSize})`,
              }
            : {
                generalUsedBytes: sql`GREATEST(0, COALESCE(${storageUsage.generalUsedBytes}, 0) - ${fileSize})`,
              };

      await db
        .update(storageUsage)
        .set(updateField)
        .where(eq(storageUsage.email, email));
    }

    logger.info(
      { email, fileKey, fileSize },
      "[storage/files DELETE] file removed",
    );
    return NextResponse.json(ok(null, "File deleted"), { status: 200 });
  } catch (err) {
    logger.error(formatApiError(req, err), "[storage/files DELETE]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
