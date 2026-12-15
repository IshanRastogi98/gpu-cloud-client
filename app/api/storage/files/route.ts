import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage, uploadGrants } from "@/drizzle/schema";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import {
  supabase,
  UPLOADS_BUCKET,
  RESULTS_BUCKET,
  GENERAL_BUCKET,
} from "@/lib/supabase";
import { getUserByEmail } from "@/lib/user";
import { getMaxInputBytes, getMaxOutputBytes } from "@/lib/job-catalog";
import { ok, fail } from "@/types/api";
import type { StorageFile, StorageUsage, BucketStorage } from "@/types/storage";

const UPLOADS_LIMIT_MB = Math.round(getMaxInputBytes() / (1024 * 1024));
const RESULTS_LIMIT_MB = Math.round(getMaxOutputBytes() / (1024 * 1024));
const GENERAL_LIMIT_MB = Number(process.env.MAX_GENERAL_MB) || 5;

async function listNestedPrefix(
  bucketName: string,
  basePrefix: string,
): Promise<{ files: StorageFile[]; listComplete: boolean }> {
  const { data: folders, error: rootErr } = await supabase.storage
    .from(bucketName)
    .list(basePrefix, { limit: 100 });
  if (rootErr) return { files: [], listComplete: false };

  const folderNames = (folders ?? [])
    .filter((f) => f.name !== ".emptyFolderPlaceholder")
    .map((f) => f.name);

  let listComplete = (folders ?? []).length < 100;
  const nestedArrays = await Promise.all(
    folderNames.map(async (folder) => {
      const { data: objects, error } = await supabase.storage
        .from(bucketName)
        .list(`${basePrefix}/${folder}`, { limit: 100 });
      if (error) {
        listComplete = false;
        return [];
      }
      if ((objects ?? []).length >= 100) listComplete = false;
      return (objects ?? [])
        .filter((f) => f.name !== ".emptyFolderPlaceholder")
        .map((obj) => ({
          name: obj.name,
          key: `${basePrefix}/${folder}/${obj.name}`,
          size: obj.metadata?.size ?? 0,
          uploadedAt: obj.created_at ?? new Date().toISOString(),
        }));
    }),
  );

  return { files: nestedArrays.flat(), listComplete };
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  const email = session.user.email.toLowerCase().trim();
  const userId = session.user.id || (await getUserByEmail(email))?.id;

  try {
    const userJobs = await db
      .select({
        id: jobs.id,
        jobName: jobs.jobName,
        jobType: jobs.jobType,
        inputUrl: jobs.inputUrl,
        outputUrl: jobs.outputUrl,
      })
      .from(jobs)
      .where(eq(jobs.email, email));

    const uploadPrefixes = Array.from(
      new Set([
        ...(userId ? [`uploads/${userId}`] : []),
        `uploads/${email}`,
      ]),
    );
    const uploadsResults = await Promise.all(
      uploadPrefixes.map((p) => listNestedPrefix(UPLOADS_BUCKET, p)),
    );
    const uploadsFiles = uploadsResults.flatMap((r) => r.files);
    const uploadsComplete = uploadsResults.every((r) => r.listComplete);

    uploadsFiles.forEach((file) => {
      const matchingJob = userJobs.find(
        (job) => job.inputUrl && job.inputUrl.endsWith(file.name),
      );
      if (matchingJob) {
        file.jobName = matchingJob.jobName ?? undefined;
        file.jobType = matchingJob.jobType ?? undefined;
      }
    });

    const resultPrefixes = Array.from(new Set([`results/${email}`, email]));
    const resultResults = await Promise.all(
      resultPrefixes.map((p) => listNestedPrefix(RESULTS_BUCKET, p)),
    );
    const resultFiles = resultResults.flatMap((r) => r.files);
    const resultsComplete = resultResults.every((r) => r.listComplete);

    resultFiles.forEach((file) => {
      const matchingJob = userJobs.find(
        (job) => job.outputUrl && job.outputUrl.endsWith(file.name),
      );
      if (matchingJob) {
        file.jobName = matchingJob.jobName ?? undefined;
        file.jobType = matchingJob.jobType ?? undefined;
      }
    });

    const generalPrefixes = Array.from(
      new Set([
        ...(userId ? [`workspace/${userId}`] : []),
        `workspace/${email}`,
      ]),
    );
    let generalComplete = true;
    const generalFilesArrays = await Promise.all(
      generalPrefixes.map(async (prefix) => {
        const { data: objects, error } = await supabase.storage
          .from(GENERAL_BUCKET)
          .list(prefix, { limit: 100 });
        if (error) {
          generalComplete = false;
          return [];
        }
        if ((objects ?? []).length >= 100) generalComplete = false;
        return (objects ?? [])
          .filter((f) => f.name !== ".emptyFolderPlaceholder")
          .map((obj) => ({
            name: obj.name,
            key: `${prefix}/${obj.name}`,
            size: obj.metadata?.size ?? 0,
            uploadedAt: obj.created_at ?? new Date().toISOString(),
          }));
      }),
    );
    const generalFiles: StorageFile[] = generalFilesArrays.flat();

    // Reconcile drifted DB counters when Supabase listings completed cleanly (preserving live unexpired grants)
    const usageRows = await db
      .select()
      .from(storageUsage)
      .where(eq(storageUsage.email, email))
      .limit(1);
    const dbUsage = usageRows[0] || {
      uploadsUsedBytes: 0,
      resultsUsedBytes: 0,
      generalUsedBytes: 0,
    };

    const [activeGrantRow] = await db
      .select({
        total: sql<number>`COALESCE(SUM(${uploadGrants.claimedSizeBytes}), 0)::bigint`,
      })
      .from(uploadGrants)
      .where(
        and(
          eq(uploadGrants.email, email),
          isNull(uploadGrants.consumedAt),
          gt(uploadGrants.expiresAt, new Date()),
        ),
      );

    const activeGrantBytes = Number(activeGrantRow?.total ?? 0);
    const reconciledUploadsBytes = uploadsComplete
      ? uploadsFiles.reduce((s, f) => s + f.size, 0) + activeGrantBytes
      : dbUsage.uploadsUsedBytes ?? 0;
    const reconciledResultsBytes = resultsComplete
      ? resultFiles.reduce((s, f) => s + f.size, 0)
      : dbUsage.resultsUsedBytes ?? 0;
    const reconciledGeneralBytes = generalComplete
      ? generalFiles.reduce((s, f) => s + f.size, 0)
      : dbUsage.generalUsedBytes ?? 0;

    if (
      usageRows.length > 0 &&
      (reconciledUploadsBytes !== (dbUsage.uploadsUsedBytes ?? 0) ||
        reconciledResultsBytes !== (dbUsage.resultsUsedBytes ?? 0) ||
        reconciledGeneralBytes !== (dbUsage.generalUsedBytes ?? 0))
    ) {
      await db
        .update(storageUsage)
        .set({
          uploadsUsedBytes: reconciledUploadsBytes,
          resultsUsedBytes: reconciledResultsBytes,
          generalUsedBytes: reconciledGeneralBytes,
        })
        .where(eq(storageUsage.email, email))
        .catch(() => {});
    }

    const uploadsBucket: BucketStorage = {
      bucketName: "Uploads",
      bucketId: "uploads",
      usedMb: reconciledUploadsBytes / (1024 * 1024),
      limitMb: UPLOADS_LIMIT_MB,
      files: uploadsFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    const resultsBucket: BucketStorage = {
      bucketName: "Results",
      bucketId: "results",
      usedMb: reconciledResultsBytes / (1024 * 1024),
      limitMb: RESULTS_LIMIT_MB,
      files: resultFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    const generalBucket: BucketStorage = {
      bucketName: "General",
      bucketId: "general",
      usedMb: reconciledGeneralBytes / (1024 * 1024),
      limitMb: GENERAL_LIMIT_MB,
      files: generalFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    const payload: StorageUsage = {
      buckets: [uploadsBucket, resultsBucket, generalBucket],
    };

    return NextResponse.json(ok(payload, "Storage fetched"), { status: 200 });
  } catch (err) {
    logger.error(formatApiError(req, err), "[storage/files GET]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
