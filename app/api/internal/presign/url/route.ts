import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types";
import { NextResponse } from "next/server";

const supabaseUrl = process.env.SUPABASE_URL!;
const UPLOADS_BUCKET = process.env.SUPABASE_UPLOADS_BUCKET!;
const RESULTS_BUCKET = process.env.SUPABASE_RESULTS_BUCKET!;
const GENERAL_BUCKET = process.env.SUPABASE_GENERAL_BUCKET!;

export async function GET(req: Request) {
  try {
    // 1. Auth check
    const authHeader = req.headers.get("Authorization");
    const expectedAuth = `Bearer ${process.env.AGENT_SECRET}`;
    if (!authHeader || authHeader !== expectedAuth) {
      return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
    }

    // 2. Parse data from searchParams
    const url = new URL(req.url);
    const key = url.searchParams.get("key") || "";
    const bucket =
      (url.searchParams.get("bucket") as "uploads" | "results" | "general") ||
      "";

    if (key.trim() === "" || bucket.trim() === "")
      return NextResponse.json(fail("Invalid request", 400), { status: 400 });

    const bucketName =
      bucket === "uploads"
        ? UPLOADS_BUCKET
        : bucket === "results"
          ? RESULTS_BUCKET
          : GENERAL_BUCKET;

    const finalUrl = `${supabaseUrl}/storage/v1/object/${bucket === "general" ? "public" : "sign"}/${bucketName}/${key}`;

    return NextResponse.json(
      ok({ url: finalUrl }, "Generated URL successfully", 200),
      { status: 200 },
    );
  } catch (error) {
    logger.error(
      {
        err,
      },
      "[internal/presign/url]",
    );
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
