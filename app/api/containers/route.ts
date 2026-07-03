import { auth } from "@/app/api/auth/[...nextauth]/route";
import { proxyToHost } from "@/lib/host-proxy";
import { fail } from "@/types/api";

// Lists all containers for the current user — forwarded to GPU host
export async function GET() {
  const session = await auth();
  if (!session?.user)
    return Response.json(fail("Unauthorized", 401), { status: 401 });

  return proxyToHost("/containers");
}
