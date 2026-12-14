import { NextResponse } from "next/server";
import { z } from "zod";
import { logger, formatApiError } from "@/lib/logger";
import { ok, fail } from "@/types/api";
import { verifyHostTokenWithNonce } from "@/lib/jwt";
import { closeOutContainerInDb } from "@/lib/container-lifecycle";

const CloseoutSchema = z.object({
  stoppedAt: z.string().datetime().optional(),
  actualDurationSeconds: z.number().int().nonnegative().optional(),
  reason: z.enum([
    "USER_STOPPED",
    "TIMEOUT",
    "BALANCE_EXHAUSTED",
    "MAX_DURATION_EXCEEDED",
    "HOST_SHUTDOWN",
    "CONTAINER_DISAPPEARED",
    "ERROR",
  ]),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (
    !(await verifyHostTokenWithNonce(
      req,
      "/api/internal/containers/:id/closeout",
    ))
  ) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const { id } = await params;
    const containerRowId = parseInt(id, 10);
    if (isNaN(containerRowId)) {
      return NextResponse.json(fail("Invalid container ID", 400), {
        status: 400,
      });
    }

    const body = await req.json();
    const parsed = CloseoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const result = await closeOutContainerInDb(
      containerRowId,
      parsed.data.reason,
      1,
    );
    if (!result.success) {
      return NextResponse.json(
        fail(result.error || "Closeout failed", 500),
        { status: 500 },
      );
    }

    return NextResponse.json(
      ok(
        {
          alreadyClosed: result.alreadyClosed,
          billedAmountPaise: result.billedAmountPaise,
          elapsedMinutes: result.elapsedMinutes,
        },
        result.alreadyClosed
          ? "Container already closed"
          : "Container closed out and billed successfully",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[internal/containers/closeout]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

