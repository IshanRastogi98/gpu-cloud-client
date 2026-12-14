import { logger } from "@/lib/logger";

export function getClientIp(req: Request): string | null {
  const raw =
    req.headers.get("x-vercel-forwarded-for") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for");

  if (!raw) return null;
  const first = raw.split(",")[0]?.trim();
  return first ? first : null;
}

export function resolveRateLimitIp(req: Request, context: string): string {
  const ip = getClientIp(req);
  if (ip) return ip;

  if (process.env.NODE_ENV === "production") {
    logger.warn(
      { context },
      "[request-ip] Missing client IP header in production",
    );
    return "missing-ip";
  }

  return "local-dev";
}
