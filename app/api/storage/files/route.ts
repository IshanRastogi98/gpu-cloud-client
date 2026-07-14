import { logger } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { storageUsage } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import {
  supabase,
  UPLOADS_BUCKET,
  RESULTS_BUCKET,
  GENERAL_BUCKET,
} from "@/lib/supabase";
import { ok, fail } from "@/types/api";
import type { StorageFile, StorageUsage, BucketStorage } from "@/types/storage";

const UPLOADS_LIMIT_MB = Number(process.env.MAX_STORAGE_MB) || 36;
const RESULTS_LIMIT_MB = Number(process.env.MAX_RESULTS_MB) || 50;
const GENERAL_LIMIT_MB = Number(process.env.MAX_GENERAL_MB) || 5;

export async function GET(_req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const email = session.user.email;

  try {
    const { jobs } = await import("@/drizzle/schema");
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

    // --- UPLOADS BUCKET ---
    const { data: uploadFolders } = await supabase.storage
      .from(UPLOADS_BUCKET)
      .list(`uploads/${email}`, { limit: 100 });
    const uploadFilePromises = (uploadFolders ?? []).map(async (folder) => {
      const { data: objects } = await supabase.storage
        .from(UPLOADS_BUCKET)
        .list(`uploads/${email}/${folder.name}`, { limit: 100 });
      return (objects ?? []).map((obj) => ({
        name: obj.name,
        key: `uploads/${email}/${folder.name}/${obj.name}`,
        size: obj.metadata?.size ?? 0,
        uploadedAt: obj.created_at ?? new Date().toISOString(),
      }));
    });
    const uploadsArrays = await Promise.all(uploadFilePromises);
    const uploadsFiles: StorageFile[] = uploadsArrays
      .flat()
      .filter((f) => f.name !== ".emptyFolderPlaceholder");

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
    const uploadsUsedMb = (dbUsage.uploadsUsedBytes ?? 0) / (1024 * 1024);

    const uploadsBucket: BucketStorage = {
      bucketName: "Uploads",
      bucketId: "uploads",
      usedMb: uploadsUsedMb,
      limitMb: UPLOADS_LIMIT_MB,
      files: uploadsFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    // --- RESULTS BUCKET ---
    const { data: resultFolderObjects } = await supabase.storage
      .from(RESULTS_BUCKET)
      .list(`${email}`, { limit: 100 });

    logger.info({ resultFolderObjects, email }, "resultFolderObjects");

    const resultFolderNames = (resultFolderObjects ?? [])
      .filter((f) => f.name !== ".emptyFolderPlaceholder")
      .map((obj) => obj.name);

    logger.info({ resultFolderNames }, "resultFolderNames");

    const resultsFileObjects = await Promise.all(
      resultFolderNames.map(async (id) => {
        const { data, error } = await supabase.storage
          .from(RESULTS_BUCKET)
          .list(`${email}/${id}`);

        if (error) {
          logger.error(
            {
              err,
            },
            "Failed to list result folder",
          );
          return []; // don't let one bad folder kill the whole listing
        }

        return (data ?? [])
          .filter((f) => f.name !== ".emptyFolderPlaceholder")
          .map((f) => ({
            name: f.name,
            key: `${email}/${id}/${f.name}`,
            size: f.metadata?.size ?? 0,
            uploadedAt: f.created_at ?? new Date().toISOString(),
          }));
      }),
    );

    logger.info(
      { resultsFileObjects, resultFolderNames },
      "resultsFileObjects",
    );

    const resultFiles: StorageFile[] = resultsFileObjects.flat();
    logger.info({ resultFiles }, "resultsFiles");
    resultFiles.forEach((file) => {
      const matchingJob = userJobs.find(
        (job) => job.outputUrl && job.outputUrl.endsWith(file.name),
      );
      if (matchingJob) {
        file.jobName = matchingJob.jobName ?? undefined;
        file.jobType = matchingJob.jobType ?? undefined;
      }
    });

    const resultsUsedMb = (dbUsage.resultsUsedBytes ?? 0) / (1024 * 1024);

    const resultsBucket: BucketStorage = {
      bucketName: "Results",
      bucketId: "results",
      usedMb: resultsUsedMb,
      limitMb: RESULTS_LIMIT_MB,
      files: resultFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    // --- GENERAL BUCKET ---
    const { data: generalObjects } = await supabase.storage
      .from(GENERAL_BUCKET)
      .list(`workspace/${email}`, { limit: 100 });
    const generalFiles: StorageFile[] = (generalObjects ?? [])
      .filter((f) => f.name !== ".emptyFolderPlaceholder")
      .map((obj) => ({
        name: obj.name,
        key: `workspace/${email}/${obj.name}`,
        size: obj.metadata?.size ?? 0,
        uploadedAt: obj.created_at ?? new Date().toISOString(),
      }));

    const generalUsedMb = (dbUsage.generalUsedBytes ?? 0) / (1024 * 1024);

    const generalBucket: BucketStorage = {
      bucketName: "General",
      bucketId: "general",
      usedMb: generalUsedMb,
      limitMb: GENERAL_LIMIT_MB,
      files: generalFiles.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
      ),
    };

    const payload: StorageUsage = {
      buckets: [uploadsBucket, resultsBucket, generalBucket],
    };

    return Response.json(ok(payload, "Storage fetched"), { status: 200 });
  } catch (err) {
    logger.error(
      {
        path:
          typeof req !== "undefined"
            ? req.url
            : typeof request !== "undefined"
              ? request.url
              : undefined,
        method:
          typeof req !== "undefined"
            ? req.method
            : typeof request !== "undefined"
              ? request.method
              : undefined,
        error_kind: err instanceof Error ? err.name : undefined,
        error_message: err instanceof Error ? err.message : String(err),
        error_stack: err instanceof Error ? err.stack : undefined,
      },
      "[storage/files GET]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
