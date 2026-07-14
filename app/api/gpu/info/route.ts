import { auth } from "@/app/api/auth/[...nextauth]/route";
import { hostHttp } from "@/lib/host";
import { getOnlineHostUrl, proxyToHost } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { logger } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import axios from "axios";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    // if (process.env.MOCK_GPU === "true") {
    //   const { MOCK_GPU_INFO } = await import("@/lib/mocks/gpu.mock");
    //   return NextResponse.json(
    //     ok(MOCK_GPU_INFO, "Fetched mock GPU info", 200),
    //     { status: 200 },
    //   );
    // }

    const token = mintScopedToken(null, "gpu/info");
    const tunnelUrl = await getOnlineHostUrl();
    if (!tunnelUrl) {
      return NextResponse.json(fail("No GPU host online", 503), {
        status: 503,
      });
    }
    const res = await hostHttp.get(`${tunnelUrl}/gpu/info`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return NextResponse.json(ok(res.data.data, "Fetched GPU info", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[gpu/info] Failed to fetch GPU info",
    );
    if (axios.isAxiosError(err)) {
      logger.error(
        {
          err,
        },
        "[gpu/available] Error while fetching available GPUs",
      );

      if (err.response?.status !== 500) {
        return NextResponse.json(fail("No GPU host online", 503), {
          status: 503,
        });
      }
    }
    return NextResponse.json(fail("Failed to fetch GPU info", 500), {
      status: 500,
    });
  }
}
