import crypto from "crypto";

export const MIN_CRON_SECRET_LENGTH = 16;

export function verifyCronSecret(req: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || cronSecret.length < MIN_CRON_SECRET_LENGTH) {
    return false;
  }

  const expectedAuth = Buffer.from(`Bearer ${cronSecret}`);
  const actualAuth = Buffer.from(req.headers.get("authorization") ?? "");

  if (expectedAuth.length !== actualAuth.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedAuth, actualAuth);
}

