import { NextResponse } from "next/server";
import { ok } from "@/types";

export async function GET(req: Request) {
  return NextResponse.json(ok({ ok: true }, "Ping successful", 200), {
    status: 200,
  });
}
