import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { getWorkspaceDownloadUrl, getResultDownloadUrl } from "@/lib/supabase";
import { ok, fail } from "@/types/api";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { key } = await params;
  const fileKey = key.join("/");

  const isUploads = fileKey.startsWith(`uploads/${session.user.email}/`);
  const isWorkspace = fileKey.startsWith(`workspace/${session.user.email}/`);
  const isResults = fileKey.startsWith(`${session.user.email}/`);

  if (!isUploads && !isWorkspace && !isResults) {
    return Response.json(fail("Forbidden", 403), { status: 403 });
  }

  try {
    let downloadUrl: string;
    if (isUploads) {
      // Need a new helper for uploads bucket or just use supabase.storage
      const { supabase, UPLOADS_BUCKET } = await import("@/lib/supabase");
      const { data, error } = await supabase.storage
        .from(UPLOADS_BUCKET)
        .createSignedUrl(fileKey, 3600);
      if (error) throw error;
      downloadUrl = data.signedUrl;
    } else if (isResults) {
      downloadUrl = await getResultDownloadUrl(fileKey);
    } else {
      downloadUrl = await getWorkspaceDownloadUrl(fileKey);
    }

    logger.info(
      { email: session.user.email, fileKey },
      "[storage/files/download] signed URL issued",
    );
    return Response.json(ok({ downloadUrl }, "Download URL generated"), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[storage/files/download]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
