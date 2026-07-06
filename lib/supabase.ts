import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!; // service role — bypasses RLS on server

// Bucket name constants — driven by env vars so no code change needed per environment
export const UPLOADS_BUCKET = process.env.SUPABASE_UPLOADS_BUCKET!; // gpucloud-uploads (private, 36MB)
export const RESULTS_BUCKET = process.env.SUPABASE_RESULTS_BUCKET!; // gpucloud-results (private, 50MB)
export const GENERAL_BUCKET = process.env.SUPABASE_GENERAL_BUCKET!; // gpucloud-general (public, 5MB)

export const supabase = createClient(supabaseUrl, supabaseKey);

// ─── Uploads Bucket (job input files — private, deleted after job ends) ──────

/**
 * Returns a signed URL for the client to PUT a job input file directly
 * to Supabase Storage, bypassing Vercel entirely.
 */
export async function getJobUploadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(UPLOADS_BUCKET)
    .createSignedUploadUrl(key);
  if (error) throw new Error(`[supabase/getJobUploadUrl] ${error.message}`);
  return data.signedUrl;
}

/**
 * Returns a 1-hour signed URL for the GPUHost to GET (download) the job input file.
 */
export async function getJobDownloadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(UPLOADS_BUCKET)
    .createSignedUrl(key, 3600);
  if (error) throw new Error(`[supabase/getJobDownloadUrl] ${error.message}`);
  return data.signedUrl;
}

// ─── Results Bucket (job output files — private, deleted after download) ─────

/**
 * Returns a 1-hour signed download URL for a completed job result.
 * The file is deleted immediately after this URL is generated (see download route).
 */
export async function getResultDownloadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(RESULTS_BUCKET)
    .createSignedUrl(key, 3600); // 1 hour TTL
  if (error)
    throw new Error(`[supabase/getResultDownloadUrl] ${error.message}`);
  return data.signedUrl;
}

/**
 * Returns a signed URL for the GPUHost to PUT the completed result file.
 */
export async function getResultUploadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(RESULTS_BUCKET)
    .createSignedUploadUrl(key);
  if (error) throw new Error(`[supabase/getResultUploadUrl] ${error.message}`);
  return data.signedUrl;
}

// ─── General Bucket (workspace files — public, persistent) ───────────────────

/**
 * Returns a signed URL for the client to PUT a workspace/general file.
 */
export async function getWorkspaceUploadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(GENERAL_BUCKET)
    .createSignedUploadUrl(key);
  if (error)
    throw new Error(`[supabase/getWorkspaceUploadUrl] ${error.message}`);
  return data.signedUrl;
}

/**
 * Returns a 1-hour signed download URL for a workspace file.
 */
export async function getWorkspaceDownloadUrl(key: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(GENERAL_BUCKET)
    .createSignedUrl(key, 3600);
  if (error)
    throw new Error(`[supabase/getWorkspaceDownloadUrl] ${error.message}`);
  return data.signedUrl;
}

/**
 * Public URL for a general bucket file (bucket must be set to public in Supabase).
 */
export function getPublicUrl(key: string): string {
  const { data } = supabase.storage.from(GENERAL_BUCKET).getPublicUrl(key);
  return data.publicUrl;
}
export function getFinalUrl(
  key: string,
  bucket: "uploads" | "results" | "general",
): string {
  const bucketName =
    bucket === "uploads"
      ? UPLOADS_BUCKET
      : bucket === "results"
        ? RESULTS_BUCKET
        : GENERAL_BUCKET;

  const url = `${supabaseUrl}/storage/v1/object/${bucket === "general" ? "public" : "sign"}/${bucketName}/${key}`;
  return url;
}

// ─── Shared Utilities ─────────────────────────────────────────────────────────

/**
 * Delete a file from any bucket. Used for cleanup after job completion/failure/download.
 */
export async function deleteFile(
  bucket: "uploads" | "results" | "general",
  key: string,
): Promise<void> {
  const bucketName =
    bucket === "uploads"
      ? UPLOADS_BUCKET
      : bucket === "results"
        ? RESULTS_BUCKET
        : GENERAL_BUCKET;

  const { error } = await supabase.storage.from(bucketName).remove([key]);
  if (error) throw new Error(`[supabase/deleteFile] ${error.message}`);
}

/**
 * Extract the storage key from a full Supabase sign/public URL.
 * e.g. https://xxx.supabase.co/storage/v1/object/sign/gpucloud-uploads/foo/bar.mp4
 * e.g. https://xxx.supabase.co/storage/v1/object/public/gpucloud-general/foo/bar.mp4
 *   → foo/bar.mp4
 */
export function extractKeyFromUrl(
  url: string,
  bucket: "uploads" | "results" | "general",
): string {
  const bucketName =
    bucket === "uploads"
      ? UPLOADS_BUCKET
      : bucket === "results"
        ? RESULTS_BUCKET
        : GENERAL_BUCKET;

  const prefix = `${supabaseUrl}/storage/v1/object/${bucket === "general" ? "public" : "sign"}/${bucketName}/`;
  return url.replace(prefix, "");
}
