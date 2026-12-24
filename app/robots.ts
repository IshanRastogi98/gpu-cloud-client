import type { MetadataRoute } from "next";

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

export default function robots(): MetadataRoute.Robots {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "https://gpu-cloud-pi.vercel.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOW_PRIVATE,
      },
      {
        userAgent: ["OAI-SearchBot", "PerplexityBot", "Google-Extended"],
        allow: [
          "/",
          "/workloads",
          "/pricing",
          "/guides/",
          "/security",
          "/faq",
          "/privacy",
          "/terms",
        ],
        disallow: DISALLOW_PRIVATE,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
