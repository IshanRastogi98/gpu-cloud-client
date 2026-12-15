import { NextResponse } from "next/server";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { ok, fail } from "@/types/api";
import {
  ENABLED_JOB_TYPES,
  JOB_CATALOG,
  getCpuDiscountPct,
  getMaxInputBytes,
  getMaxOutputBytes,
} from "@/lib/job-catalog";
import { HOURLY_RATE_PAISE } from "@/lib/container-lifecycle";
import { logger, formatApiError } from "@/lib/logger";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    const enabledJobs = ENABLED_JOB_TYPES.map((id) => {
      const entry = JOB_CATALOG[id];
      return {
        id: entry.id,
        label: entry.label,
        allowedExtensions: entry.allowedExtensions,
        outputExtension: entry.outputExtension,
        outputMime: entry.outputMime,
        maxRuntimeMinutes: entry.maxRuntimeMinutes,
        gpuEligible: entry.gpuEligible,
      };
    });

    return NextResponse.json(
      ok(
        {
          enabledJobTypes: ENABLED_JOB_TYPES,
          jobs: enabledJobs,
          maxInputBytes: getMaxInputBytes(),
          maxOutputBytes: getMaxOutputBytes(),
          cpuJobDiscountPct: getCpuDiscountPct(),
          hourlyRatePaise: HOURLY_RATE_PAISE,
        },
        "Catalog fetched",
        200,
      ),
      { status: 200 },
    );
  } catch (err) {
    logger.error(formatApiError(req, err), "[catalog]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}

