import { NextResponse } from "next/server";
import { fail } from "@/types/api";

export async function GET() {
  return NextResponse.json(fail("Deprecated: use /api/jobs/my", 410), {
    status: 410,
  });
}
