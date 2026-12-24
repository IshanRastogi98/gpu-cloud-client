const ALLOW_TRAINING = false;

const PRIVATE_PATHS = [
  "/api/",
  "/instances",
  "/jobs",
  "/billing",
  "/storage",
  "/monitor",
  "/workspace-guides",
  "/auth/",
  "/test-top-up",
];

function buildGroup(agent: string, allowed = true): string {
  return [
    `User-agent: ${agent}`,
    `Content-Signal: search=yes, ai-input=yes, ai-train=${ALLOW_TRAINING ? "yes" : "no"}`,
    ...(allowed
      ? ["Allow: /", ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`)]
      : ["Disallow: /"]),
  ].join("\n");
}

export function GET(): Response {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

  const body = [
    ...["*", "Googlebot", "OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"].map(
      (agent) => buildGroup(agent, true),
    ),
    ...["GPTBot", "ClaudeBot", "Google-Extended"].map((agent) =>
      buildGroup(agent, ALLOW_TRAINING),
    ),
    `Host: ${baseUrl}\nSitemap: ${baseUrl}/sitemap.xml`,
    "",
  ].join("\n\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
