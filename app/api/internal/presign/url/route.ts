import { NextResponse } from "next/server";
import { fail } from "@/types";

export async function GET() {
  return NextResponse.json(
    fail("Deprecated: URLs are bound server-side on the control plane", 410),
    { status: 410 },
  );
}
