import { NextResponse } from "next/server";
import { getJobDownloadUrl } from "@/lib/supabase";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types";

export async function GET(req: Request) {
  try {
    // 1. Auth check
    const authHeader = req.headers.get("Authorization");
    const expectedAuth = `Bearer ${process.env.AGENT_SECRET}`;
    if (!authHeader || authHeader !== expectedAuth) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    // 2. Parse key from query params
    const { searchParams } = new URL(req.url);
    const key = searchParams.get("key");

    if (!key) {
      return NextResponse.json(fail("Missing 'key' query parameter", 400), {
        status: 400,
      });
    }

    // 3. Generate presigned URL
    const signedUrl = await getJobDownloadUrl(key);

    return NextResponse.json(
      ok({ signedUrl }, "Generated download URL successfully", 201),
      { status: 201 },
    );
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[internal/presign/download GET]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
