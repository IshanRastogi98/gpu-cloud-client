import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { containers, users } from "@/drizzle/schema";
import { ok, fail } from "@/types/api";
import { eq, inArray } from "drizzle-orm";
import axios from "axios";
import { getOnlineHostDetails, getOnlineHostUrl } from "@/lib/host-proxy";
import { mintScopedToken } from "@/lib/jwt";
import { NextResponse } from "next/server";
import z from "zod";

const RequestBody = z.object({
  gpuName: z
    .string()
    .min(1, "GPU name cannot be empty")
    .max(255, "GPU name cannot be more than 255 characters"),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    const body = await req.json();

    const parsed = RequestBody.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        fail(parsed.error?.message ?? "Invalid request body", 400),
        { status: 400 },
      );
    }

    const userResult = await db
      .select()
      .from(users)
      .where(eq(users.email, session.user.email))
      .limit(1);
    if (!userResult.length)
      return Response.json(fail("User not found", 404), { status: 404 });

    // §5C: Launch guard — minimum ₹50 balance (5000 paise = 2hr minimum viable session)
    const MINIMUM_BALANCE_PAISE = 5000;
    if ((userResult[0].creditsBalancePaise ?? 0) < MINIMUM_BALANCE_PAISE) {
      return Response.json(
        fail("Insufficient credits — please top up before launching", 402),
        { status: 402 },
      );
    }

    // Insert locking row (Concurrency Guard via DB Unique Constraint)
    let row;
    try {
      const inserted = await db
        .insert(containers)
        .values({
          email: session.user.email,
          status: "booting",
        })
        .returning();

      row = inserted[0];
    } catch (err: any) {
      if (
        err.cause?.code === "23505" &&
        err.cause?.constraint === "one_active_container_per_user"
      ) {
        return NextResponse.json(
          fail("You already have an active or booting container", 409),
          { status: 409 },
        );
      }

      throw err;
    }

    // Call Host API
    // const hostUrl = await getOnlineHostUrl();
    const { url: hostUrl, gpuName, vramMb, id } = await getOnlineHostDetails();
    if (!hostUrl) {
      // Rollback the booting lock
      await db.delete(containers).where(eq(containers.id, row.id));
      return Response.json(fail("No GPU host online", 503), { status: 503 });
    }

    const token = mintScopedToken(null, "launch", 60);

    try {
      const response = await axios.post(
        `${hostUrl}/containers/launch`,
        {
          userEmail: session.user.email,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 20000, // 20s to allow docker pull if needed
        },
      );

      const { containerId, tunnelUrl, jupyterToken, gpuId } =
        response.data.data;

      // Update DB to running
      await db
        .update(containers)
        .set({
          containerId,
          tunnelUrl,
          jupyterToken,
          status: "running",
          gpuId: gpuId,
          hostId: id,
        })
        .where(eq(containers.id, row.id));

      return Response.json(
        ok(
          { containerId, tunnelUrl, jupyterToken },
          "Container launched successfully",
          201,
        ),
        { status: 201 },
      );
    } catch (err: any) {
      logger.error(
        formatApiError(req, err),
        "[containers/launch] Host API failed",
      );

      // Rollback DB
      await db
        .update(containers)
        .set({ status: "failed" })
        .where(eq(containers.id, row.id));

      return Response.json(fail("Failed to launch container on host", 502), {
        status: 502,
      });
    }
  } catch (err) {
    logger.error(formatApiError(req, err), "[containers/launch]");
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
