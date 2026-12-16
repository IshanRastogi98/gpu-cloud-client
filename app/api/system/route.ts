import { auth } from "@/app/api/auth/[...nextauth]/route";
import { hostHttp } from "@/lib/host";
import { getOnlineHostUrl } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { logger, formatApiError } from "@/lib/logger";
import { fail, ok } from "@/types/api";
import axios from "axios";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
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
  } catch (err: unknown) {
    logger.error(
      formatApiError(req, err),
      "[system/info] Failed to fetch system info",
    );
    if (axios.isAxiosError(err) && err.response?.status !== 500) {
      return NextResponse.json(fail("No GPU host online", 503), {
        status: 503,
      });
    }
    return NextResponse.json(fail("Failed to fetch system info", 500), {
      status: 500,
    });
  }
}
