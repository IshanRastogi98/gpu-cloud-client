import { logger, formatApiError } from "@/lib/logger";
import { auth } from "@/app/api/auth/[...nextauth]/route";
import { db } from "@/lib/db";
import { jobs } from "@/drizzle/schema";
import { SubmitJobSchema } from "@/lib/schemas/job.schema";
import { ok, fail } from "@/types/api";
import { getFinalUrl, getPublicUrl } from "@/lib/supabase";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  try {
    const parsed = SubmitJobSchema.safeParse(await req.json());
    if (!parsed.success) {
      return Response.json(
        fail("Validation failed", 400, parsed.error.issues[0]?.message),
        { status: 400 },
      );
    }

    const { jobName, jobType, fileKey, fileName, fileSize } = parsed.data;
    const inputUrl = getFinalUrl(fileKey, "uploads");

    const rows = await db
      .insert(jobs)
      .values({
        email: session.user.email,
        jobName,
        jobType,
        fileSize,
        inputUrl,
        status: "queued",
      })
      .returning();

    return Response.json(
      ok({ jobId: rows[0].id, fileName }, "Job queued", 201),
      { status: 201 },
    );
  } catch (err) {
    logger.error(
      {
        err,
      },
      "[jobs/submit]",
    );
    return Response.json(fail("Internal server error", 500), { status: 500 });
  }
}
