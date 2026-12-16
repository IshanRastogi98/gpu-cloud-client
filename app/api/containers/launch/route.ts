import { NextResponse } from "next/server";
import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq } from "drizzle-orm";
import axios from "axios";
import { getOnlineHostDetails, isValidTunnelUrl } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { normalizeEmail } from "@/lib/user";
import { z } from "zod";

const MINIMUM_BALANCE_PAISE = 2500; // 1-hour minimum balance (₹25)

const RequestBody = z.object({
  gpuName: z
    .string()
    .min(1, "GPU name cannot be empty")
    .max(255, "GPU name cannot be more than 255 characters"),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json(fail("Unauthorized", 401), { status: 401 });
  }

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(fail("Invalid JSON body", 400), {
        status: 400,
      });
    }
    const parsed = RequestBody.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        fail(
          "Validation failed",
          400,
          parsed.error.issues[0]?.message ?? "Invalid request body",
        ),
        { status: 400 },
      );
    }

    const email = normalizeEmail(session.user.email);
    const userResult = await db
      .select({
        email: users.email,
        creditsBalancePaise: users.creditsBalancePaise,
        debtPaise: users.debtPaise,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!userResult.length) {
      return NextResponse.json(fail("User not found", 404), { status: 404 });
    }

    const balance = userResult[0].creditsBalancePaise ?? 0;
    const debt = userResult[0].debtPaise ?? 0;
    if (debt > 0 || balance < MINIMUM_BALANCE_PAISE) {
      return NextResponse.json(
        fail(
          debt > 0
            ? "Outstanding wallet debt must be settled before launching"
            : "Insufficient credits — minimum ₹25 balance required to launch",
          402,
        ),
        { status: 402 },
      );
    }

    const { url: hostUrl, id: hostId } = await getOnlineHostDetails();
    if (!hostUrl) {
      return NextResponse.json(fail("No GPU host online", 503), {
        status: 503,
      });
    }

    let row;
    try {
      const inserted = await db
        .insert(containers)
        .values({
          email,
          hostId,
          status: "booting",
        })
        .returning();

      row = inserted[0];
    } catch (err: unknown) {
      const pgErr = err as { cause?: { code?: string; constraint?: string } };
      if (
        pgErr.cause?.code === "23505" &&
        pgErr.cause?.constraint === "one_active_container_per_user"
      ) {
        return NextResponse.json(
          fail("You already have an active or booting container", 409),
          { status: 409 },
        );
      }
      throw err;
    }

    const token = mintScopedToken(null, "launch", 60);

    try {
      const response = await axios.post(
        `${hostUrl}/containers/launch`,
        { userEmail: session.user.email },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 20000,
        },
      );

      const payload = response.data?.data as
        | {
            containerId?: string;
            tunnelUrl?: string;
            jupyterToken?: string;
            gpuId?: string;
          }
        | undefined;

      const { containerId, tunnelUrl, jupyterToken, gpuId } = payload ?? {};

      if (!containerId || !isValidTunnelUrl(tunnelUrl)) {
        await db
          .update(containers)
          .set({ status: "failed", stoppedAt: new Date() })
          .where(eq(containers.id, row.id));
        return NextResponse.json(
          fail("Host returned invalid container or tunnel URL", 502),
          { status: 502 },
        );
      }

      await db
        .update(containers)
        .set({
          containerId,
          tunnelUrl,
          jupyterToken,
          status: "running",
          runningAt: new Date(),
          gpuId,
          hostId,
        })
        .where(eq(containers.id, row.id));

      return NextResponse.json(
        ok(
          { containerId, tunnelUrl, jupyterToken },
          "Container launched successfully",
          201,
        ),
        { status: 201 },
      );
    } catch (err: unknown) {
      logger.error(
        formatApiError(req, err),
        "[containers/launch] Host API failed",
      );

      await db
        .update(containers)
        .set({ status: "failed", stoppedAt: new Date() })
        .where(eq(containers.id, row.id));

      return NextResponse.json(
        fail("Failed to launch container on host", 502),
        {
          status: 502,
        },
      );
    }
  } catch (err) {
    logger.error(formatApiError(req, err), "[containers/launch]");
    return NextResponse.json(fail("Internal server error", 500), {
      status: 500,
    });
  }
}
