import { createClient } from "@supabase/supabase-js";
export { extractKeyFromUrl } from "@/lib/storage-shared";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const UPLOADS_BUCKET = process.env.SUPABASE_UPLOADS_BUCKET!;
export const RESULTS_BUCKET = process.env.SUPABASE_RESULTS_BUCKET!;
export const GENERAL_BUCKET = process.env.SUPABASE_GENERAL_BUCKET!;

export const supabase = createClient(supabaseUrl, supabaseKey);

export type StorageBucketKind = "uploads" | "results" | "general";

export function resolveBucketName(bucket: StorageBucketKind): string {
  if (bucket === "uploads") return UPLOADS_BUCKET;
  if (bucket === "results") return RESULTS_BUCKET;
  return GENERAL_BUCKET;
}

export async function getJobUploadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(UPLOADS_BUCKET)
    .createSignedUploadUrl(key);
  if (error) throw new Error(`[supabase/getJobUploadUrl] ${error.message}`);
  return data.signedUrl;
}

export async function getJobDownloadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(UPLOADS_BUCKET)
    .createSignedUrl(key, 3600);
  if (error) throw new Error(`[supabase/getJobDownloadUrl] ${error.message}`);
  return data.signedUrl;
}

export async function getResultDownloadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(RESULTS_BUCKET)
    .createSignedUrl(key, 3600);
  if (error) {
    throw new Error(`[supabase/getResultDownloadUrl] ${error.message}`);
  }
  return data.signedUrl;
}

export async function getResultUploadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(RESULTS_BUCKET)
    .createSignedUploadUrl(key);
  if (error) throw new Error(`[supabase/getResultUploadUrl] ${error.message}`);
  return data.signedUrl;
}

export async function getWorkspaceUploadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(GENERAL_BUCKET)
    .createSignedUploadUrl(key);
  if (error) {
    throw new Error(`[supabase/getWorkspaceUploadUrl] ${error.message}`);
  }
  return data.signedUrl;
}

export async function getWorkspaceDownloadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(GENERAL_BUCKET)
    .createSignedUrl(key, 3600);
  if (error) {
    throw new Error(`[supabase/getWorkspaceDownloadUrl] ${error.message}`);
  }
  return data.signedUrl;
}

export function getPublicUrl(key: string): string {
  const { data } = supabase.storage.from(GENERAL_BUCKET).getPublicUrl(key);
  return data.publicUrl;
}

export function getFinalUrl(key: string, bucket: StorageBucketKind): string {
  const bucketName = resolveBucketName(bucket);
  const accessKind = bucket === "general" ? "public" : "sign";
  return `${supabaseUrl}/storage/v1/object/${accessKind}/${bucketName}/${key}`;
}

export async function getObjectInfo(
  bucket: StorageBucketKind,
  key: string,
): Promise<{ size: number; lastModified?: string } | null> {
  const bucketName = resolveBucketName(bucket);
  const { data, error } = await supabase.storage.from(bucketName).info(key);
  if (error || !data) {
    return null;
  }
  const rawSize =
    typeof data.size === "number"
      ? data.size
      : Number((data as { metadata?: { size?: unknown } }).metadata?.size ?? 0);
  if (!Number.isFinite(rawSize)) {
    return null;
  }
  return {
    size: rawSize,
    lastModified: data.lastModified,
  };
}

export async function deleteFile(
  bucket: StorageBucketKind,
  key: string,
): Promise<void> {
  const bucketName = resolveBucketName(bucket);
  const { error } = await supabase.storage.from(bucketName).remove([key]);
  if (error) throw new Error(`[supabase/deleteFile] ${error.message}`);
}
