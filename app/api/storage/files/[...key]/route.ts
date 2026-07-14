import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { supabase, GENERAL_BUCKET, deleteFile } from "@/lib/supabase";
import { ok, fail } from "@/types/api";
import { jobs } from "@/drizzle/schema";
import { and, eq, like, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { key } = await params;
  // key is a catch-all segment: e.g. ['workspace', 'user@email.com', 'uuid.zip']
  const fileKey = key.join("/");

  const isUploads = fileKey.startsWith(`uploads/${session.user.email}/`);
  const isWorkspace = fileKey.startsWith(`workspace/${session.user.email}/`);
  const isResults = fileKey.startsWith(`${session.user.email}/`);

  if (!isUploads && !isWorkspace && !isResults) {
    return Response.json(fail("Forbidden", 403), { status: 403 });
  }

  try {
    // checking if a job relate dto it is not completed, if so forbid deletion
    const blockingJob = await db.query.jobs.findFirst({
      where: and(
        eq(jobs.email, session.user.email),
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
    const { UPLOADS_BUCKET, RESULTS_BUCKET } = await import("@/lib/supabase");
    const bucketName = isUploads
      ? UPLOADS_BUCKET
      : isResults
        ? RESULTS_BUCKET
        : GENERAL_BUCKET;

    // Get file size before deleting
    const { data: objects } = await supabase.storage
      .from(bucketName)
      .list(folder, { search: fileName });

    const fileObj = objects?.find((o) => o.name === fileName);
    const fileSize = fileObj?.metadata?.size ?? 0;

    await deleteFile(
      isUploads ? "uploads" : isResults ? "results" : "general",
      fileKey,
    );

    // Decrement quota for the corresponding bucket
    if (fileSize > 0) {
      const { db } = await import("@/lib/db");
      const { storageUsage } = await import("@/drizzle/schema");
      const { sql } = await import("drizzle-orm");

      let updateField;
      if (isUploads) {
        updateField = {
          uploadsUsedBytes: sql`GREATEST(0, ${storageUsage.uploadsUsedBytes} - ${fileSize})`,
        };
      } else if (isResults) {
        updateField = {
          resultsUsedBytes: sql`GREATEST(0, ${storageUsage.resultsUsedBytes} - ${fileSize})`,
        };
      } else {
        updateField = {
          generalUsedBytes: sql`GREATEST(0, ${storageUsage.generalUsedBytes} - ${fileSize})`,
        };
      }

      await db
        .update(storageUsage)
        .set(updateField)
        .where(sql`${storageUsage.email} = ${session.user.email}`);
    }

    logger.info(
      { email: session.user.email, fileKey, fileSize },
      "[storage/files DELETE] file removed",
    );
    return NextResponse.json(ok(null, "File deleted"), { status: 200 });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[storage/files DELETE]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
