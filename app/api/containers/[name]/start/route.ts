import { auth } from "@/app/api/auth/[...nextauth]/route";
import { proxyToHost } from "@/lib/host-proxy";
import { fail } from "@/types/api";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const session = await auth();
  if (!session?.user)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  const { name } = await params;
  return proxyToHost(`/containers/${name}/start`, { method: "POST" });
}
