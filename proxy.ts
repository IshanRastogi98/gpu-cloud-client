import { auth } from "@/app/api/auth/[...nextauth]/route";
import { NextResponse, type NextRequest } from "next/server";
import type { Session } from "next-auth";

const PROTECTED = [
  "/instances",
  "/jobs",
  "/billing",
  "/storage",
  "/monitor",
  "/workspace-guides",
];
const AUTH_PAGES = ["/auth/login", "/auth/register"];

const IS_DEV = process.env.NODE_ENV !== "production";

const CSP_DIRECTIVES = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${IS_DEV ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co https://lh3.googleusercontent.com https://avatars.githubusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com https://va.vercel-scripts.com https://vitals.vercel-insights.com",
  "frame-src https://api.razorpay.com https://checkout.razorpay.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

function applySecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("Content-Security-Policy", CSP_DIRECTIVES);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (process.env.NODE_ENV === "production") {
    res.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }
  return res;
}

type NextAuthMiddlewareReq = NextRequest & { auth: Session | null };

export default auth((req: NextAuthMiddlewareReq) => {
  const { pathname } = req.nextUrl;

  if (
    process.env.NODE_ENV === "production" &&
    (pathname === "/monitor" || pathname.startsWith("/monitor/"))
  ) {
    return applySecurityHeaders(new NextResponse("Not Found", { status: 404 }));
  }

  if (
    process.env.NODE_ENV === "production" &&
    pathname.startsWith("/test-top-up")
  ) {
    return applySecurityHeaders(
      new NextResponse("Not Found", { status: 404 }),
    );
  }

  const isProtected = PROTECTED.some((p) => pathname.startsWith(p));
  if (isProtected && !req.auth) {
    const loginUrl = new URL("/auth/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return applySecurityHeaders(NextResponse.redirect(loginUrl));
  }

  const isAuthPage = AUTH_PAGES.some((p) => pathname.startsWith(p));
  if (isAuthPage && req.auth?.user) {
    return applySecurityHeaders(
      NextResponse.redirect(new URL("/instances", req.url)),
    );
  }

  return applySecurityHeaders(NextResponse.next());
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|llms\\.txt|icon(?:\\.svg|\\.png)?|apple-icon|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|opengraph-image|twitter-image).*)",
  ],
};
