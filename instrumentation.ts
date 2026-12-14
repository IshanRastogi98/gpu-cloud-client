export async function register(): Promise<void> {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" ||
    process.env.NEXT_PHASE === "phase-production-build"
  ) {
    return;
  }

  const isVercelProd = process.env.VERCEL_ENV === "production";
  const isStandaloneProd =
    !process.env.VERCEL_ENV &&
    process.env.NODE_ENV === "production" &&
    process.env.STRICT_REDIS !== "false";

  if (isVercelProd || isStandaloneProd) {
    const { assertRedisConfiguredInProd } = await import("@/lib/redis");
    assertRedisConfiguredInProd();
  }
}

