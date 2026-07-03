import { auth } from "@/app/api/auth/[...nextauth]/route";
import { NextResponse } from "next/server";

// Routes that require authentication
const PROTECTED = ["/instances", "/jobs", "/billing", "/storage", "/monitor"];

export default auth((req: any) => {
  const { pathname } = req.nextUrl;

  const isProtected = PROTECTED.some((p) => pathname.startsWith(p));

  if (isProtected && !req.auth) {
    const loginUrl = new URL("/auth/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }
});

export const config = {
  // Skip static files, API routes, and Next.js internals
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
