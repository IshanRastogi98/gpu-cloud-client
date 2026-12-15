import { auth } from "@/app/api/auth/[...nextauth]/route";
import { hostHttp } from "@/lib/host";
import { getOnlineHostUrl, proxyToHost } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import axios from "axios";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    // if (process.env.MOCK_GPU === "true") {
    //   const { MOCK_AVAILABLE_GPUS } = await import("@/lib/mocks/gpu.mock");
    //   return NextResponse.json(
    //     ok(MOCK_AVAILABLE_GPUS, "Fetched mock GPUs", 200),
    //     { status: 200 },
    //   );
    // }

    const token = mintScopedToken(null, "gpu/available");
    const tunnelUrl = await getOnlineHostUrl();
    if (!tunnelUrl) {
      return NextResponse.json(ok([], "No hosts online", 200), { status: 200 });
    }

    const res = await hostHttp.get(`${tunnelUrl}/gpu/available`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    console.log(res.data);
    return NextResponse.json(ok(res.data.data, "Fetched GPUs", 200), {
      status: 200,
    });
  } catch (err) {
    if (axios.isAxiosError(err)) {
      logger.error(
        formatApiError(req, err),
        "[gpu/available] Error while fetching available GPUs",
      );

      if (err.response?.status !== 500) {
        return NextResponse.json(fail("No GPU host online", 503), {
          status: 503,
        });
      }
    }
    return NextResponse.json(fail("Failed to fetch available GPUs", 500), {
      status: 500,
    });
  }
}
