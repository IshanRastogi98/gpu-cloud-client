const DISALLOW_PRIVATE = [
  "/api/",
  "/instances",
  "/jobs",
  "/billing",
  "/storage",
  "/monitor",
  "/auth/",
  "/test-top-up",
];

const ALLOW_PUBLIC = [
  "/",
  "/workloads",
  "/pricing",
  "/guides/",
  "/security",
  "/faq",
  "/privacy",
  "/terms",
  "/llms.txt",
];

export function GET(): Response {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

  const lines: string[] = [
    "User-Agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Allow: /",
    ...DISALLOW_PRIVATE.map((path) => `Disallow: ${path}`),
    "",
    "User-Agent: OAI-SearchBot",
    "User-Agent: PerplexityBot",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    ...ALLOW_PUBLIC.map((path) => `Allow: ${path}`),
    ...DISALLOW_PRIVATE.map((path) => `Disallow: ${path}`),
    "",
    "User-Agent: Google-Extended",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Disallow: /",
    "",
    `Host: ${baseUrl}`,
    `Sitemap: ${baseUrl}/sitemap.xml`,
    "",
  ];

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
