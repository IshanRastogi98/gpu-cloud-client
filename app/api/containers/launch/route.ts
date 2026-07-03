import { auth } from "@/app/api/auth/[...nextauth]/route";
import { proxyToHost } from "@/lib/host-proxy";
import { LaunchSchema } from "@/lib/schemas/container.schema";
import { fail } from "@/types/api";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const parsed = LaunchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return Response.json(
      fail("Validation failed", 400, parsed.error.issues[0]?.message),
      { status: 400 },
    );
  }

  return proxyToHost("/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...parsed.data, email: session.user.email }),
  });
}
