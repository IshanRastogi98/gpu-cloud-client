import { NextResponse } from "next/server";
import { fail } from "@/types";

export async function POST() {
  return NextResponse.json(
    fail(
      "Deprecated: use job-scoped /api/internal/jobs/:id/presign/upload",
      410,
    ),
    { status: 410 },
  );
}
