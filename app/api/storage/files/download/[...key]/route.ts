import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import {
  getWorkspaceDownloadUrl,
  getResultDownloadUrl,
  getJobDownloadUrl,
} from "@/lib/supabase";
import { getUserByEmail } from "@/lib/user";
import { ok, fail } from "@/types/api";

export async function GET(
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

  if (fileKey.includes("..")) {
    return NextResponse.json(fail("Forbidden", 403), { status: 403 });
  }

  const isUploads =
    fileKey.startsWith(`uploads/${email}/`) ||
    (!!userId && fileKey.startsWith(`uploads/${userId}/`));
  const isWorkspace =
    fileKey.startsWith(`workspace/${email}/`) ||
    (!!userId && fileKey.startsWith(`workspace/${userId}/`));
  const isResults =
    fileKey.startsWith(`results/${email}/`) ||
    fileKey.startsWith(`${email}/`) ||
    (!!userId && fileKey.startsWith(`results/${userId}/`));

  if (!isUploads && !isWorkspace && !isResults) {
    return NextResponse.json(fail("Forbidden", 403), { status: 403 });
  }

  try {
    let downloadUrl: string;
    if (isUploads) {
      downloadUrl = await getJobDownloadUrl(fileKey);
    } else if (isResults) {
      downloadUrl = await getResultDownloadUrl(fileKey);
    } else {
      downloadUrl = await getWorkspaceDownloadUrl(fileKey);
    }

    logger.info(
      { email, fileKey },
      "[storage/files/download] signed URL issued",
    );
    return NextResponse.json(ok({ downloadUrl }, "Download URL generated"), {
      status: 200,
    });
  } catch (err) {
    logger.error(formatApiError(req, err), "[storage/files/download]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
