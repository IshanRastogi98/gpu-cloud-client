import { NextResponse } from "next/server";
import { fail } from "@/types";

export async function GET() {
  return NextResponse.json(
    fail(
      "Deprecated: use job-scoped /api/internal/jobs/:id/presign/download",
      410,
    ),
    { status: 410 },
  );
}
