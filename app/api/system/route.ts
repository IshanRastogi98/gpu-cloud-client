import { auth } from "@/app/api/auth/[...nextauth]/route";
import { hostHttp } from "@/lib/host";
import { getOnlineHostUrl, proxyToHost } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import { NextResponse } from "next/server";

// export async function GET() {
//   const session = await auth();
//   if (!session?.user)
//     return Response.json(fail("Unauthorized", 401), { status: 401 });

//   return proxyToHost("/system-info");
// }

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });

  try {
    // if (process.env.MOCK_GPU === "true") {
    //   const { MOCK_GPU_INFO } = await import("@/lib/mocks/gpu.mock");
    //   return NextResponse.json(
    //     ok(MOCK_GPU_INFO, "Fetched system info", 200),
    //     { status: 200 },
    //   );
    // }

    const token = mintScopedToken(null, "/system/info");
    const tunnelUrl = await getOnlineHostUrl();
    if (!tunnelUrl) {
      return NextResponse.json(fail("No GPU host online", 503), {
        status: 503,
      });
    }

    const res = await hostHttp.get(`${tunnelUrl}/system`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return NextResponse.json(ok(res.data.data, "Fetched system info", 200), {
      status: 200,
    });
  } catch (err) {
    logger.error(
      formatApiError(req, err),
      "[system/info] Failed to fetch system info",
    );
    return NextResponse.json(fail("Failed to fetch system info", 500), {
      status: 500,
    });
  }
}
