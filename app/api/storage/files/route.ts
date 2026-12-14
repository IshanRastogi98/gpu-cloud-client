import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs, storageUsage } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import {
  supabase,
  UPLOADS_BUCKET,
  RESULTS_BUCKET,
  GENERAL_BUCKET,
} from "@/lib/supabase";
import { getUserByEmail } from "@/lib/user";
import { ok, fail } from "@/types/api";
import type { StorageFile, StorageUsage, BucketStorage } from "@/types/storage";

const UPLOADS_LIMIT_MB = Number(process.env.MAX_STORAGE_MB) || 36;
const RESULTS_LIMIT_MB = Number(process.env.MAX_RESULTS_MB) || 50;
const GENERAL_LIMIT_MB = Number(process.env.MAX_GENERAL_MB) || 5;

async function listNestedPrefix(
  bucketName: string,
  basePrefix: string,
): Promise<StorageFile[]> {
  const { data: folders } = await supabase.storage
    .from(bucketName)
    .list(basePrefix, { limit: 100 });
  const folderNames = (folders ?? [])
    .filter((f) => f.name !== ".emptyFolderPlaceholder")
    .map((f) => f.name);

  const nestedArrays = await Promise.all(
    folderNames.map(async (folder) => {
      const { data: objects, error } = await supabase.storage
        .from(bucketName)
        .list(`${basePrefix}/${folder}`, { limit: 100 });
      if (error) return [];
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

  return nestedArrays.flat();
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
    const uploadsFiles = (
      await Promise.all(
        uploadPrefixes.map((p) => listNestedPrefix(UPLOADS_BUCKET, p)),
      )
    ).flat();

    uploadsFiles.forEach((file) => {
      const matchingJob = userJobs.find(
        (job) => job.inputUrl && job.inputUrl.endsWith(file.name),
      );
      if (matchingJob) {
        file.jobName = matchingJob.jobName ?? undefined;
        file.jobType = matchingJob.jobType ?? undefined;
      }
    });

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

    const uploadsBucket: BucketStorage = {
      bucketName: "Uploads",
      bucketId: "uploads",
      usedMb: (dbUsage.uploadsUsedBytes ?? 0) / (1024 * 1024),
      limitMb: UPLOADS_LIMIT_MB,
      files: uploadsFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    const resultPrefixes = Array.from(
      new Set([`results/${email}`, email]),
    );
    const resultFiles = (
      await Promise.all(
        resultPrefixes.map((p) => listNestedPrefix(RESULTS_BUCKET, p)),
      )
    ).flat();

    resultFiles.forEach((file) => {
      const matchingJob = userJobs.find(
        (job) => job.outputUrl && job.outputUrl.endsWith(file.name),
      );
      if (matchingJob) {
        file.jobName = matchingJob.jobName ?? undefined;
        file.jobType = matchingJob.jobType ?? undefined;
      }
    });

    const resultsBucket: BucketStorage = {
      bucketName: "Results",
      bucketId: "results",
      usedMb: (dbUsage.resultsUsedBytes ?? 0) / (1024 * 1024),
      limitMb: RESULTS_LIMIT_MB,
      files: resultFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    const generalPrefixes = Array.from(
      new Set([
        ...(userId ? [`workspace/${userId}`] : []),
        `workspace/${email}`,
      ]),
    );
    const generalFilesArrays = await Promise.all(
      generalPrefixes.map(async (prefix) => {
        const { data: objects } = await supabase.storage
          .from(GENERAL_BUCKET)
          .list(prefix, { limit: 100 });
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

    const generalBucket: BucketStorage = {
      bucketName: "General",
      bucketId: "general",
      usedMb: (dbUsage.generalUsedBytes ?? 0) / (1024 * 1024),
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
