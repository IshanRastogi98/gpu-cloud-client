import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import type { JWT } from "next-auth/jwt";

const mockDbLimit = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: (...args: unknown[]) => mockDbLimit(...args),
        }),
      }),
    }),
  },
}));

vi.mock("@/lib/user", () => ({
  getUserByEmail: vi.fn(),
  createOAuthUser: vi.fn(),
  normalizeEmail: (email: string) => email.trim().toLowerCase(),
}));

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "--font-sans", className: "font-geist" }),
  Geist_Mono: () => ({ variable: "--font-mono", className: "font-geist-mono" }),
}));

vi.mock("@vercel/analytics/next", () => ({
  Analytics: () => null,
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
  formatApiError: (_req: unknown, err: unknown) => ({
    error_message: err instanceof Error ? err.message : String(err),
  }),
}));

import manifest from "@/app/manifest";
import { GET as robotsGet } from "@/app/robots.txt/route";
import sitemap from "@/app/sitemap";
import {
  size as iconSize,
  contentType as iconContentType,
  default as Icon,
} from "@/app/icon";
import { JsonLd } from "@/components/seo/JsonLd";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import {
  DEFAULT_MAX_INPUT_MB,
  DEFAULT_MAX_OUTPUT_MB,
  getMaxInputBytes,
  getMaxOutputBytes,
} from "@/lib/job-catalog";
import {
  JobPresignRequestSchema,
  SubmitJobSchema,
} from "@/lib/schemas/job.schema";
import { metadata as rootMetadata } from "@/app/layout";
import { metadata as workloadsMetadata } from "@/app/workloads/page";
import { metadata as pricingMetadata } from "@/app/pricing/page";
import { metadata as guideMetadata } from "@/app/guides/what-is-gpu-cloud/page";
import { metadata as ffmpegGuideMetadata } from "@/app/guides/ffmpeg-video-encoding/page";
import { metadata as blenderGuideMetadata } from "@/app/guides/blender-3d-rendering/page";
import { metadata as securityMetadata } from "@/app/security/page";
import { metadata as faqMetadata } from "@/app/faq/page";
import { metadata as privacyMetadata } from "@/app/privacy/page";
import { metadata as termsMetadata } from "@/app/terms/page";

const ROOT = path.resolve(__dirname, "..");
const readProjectFile = (rel: string): string =>
  fs.readFileSync(path.join(ROOT, rel), "utf8");

describe("Unstaged changes — Favicons, Manifest, Middleware & SEO", () => {
  it("app/icon.svg is strictly square 1:1 with 512x512 output dimensions", () => {
    const svg = readProjectFile("app/icon.svg");
    const widthMatch = svg.match(/width="(\d+)"/);
    const heightMatch = svg.match(/height="(\d+)"/);
    const viewBoxMatch = svg.match(/viewBox="([^"]+)"/);

    expect(widthMatch?.[1]).toBe("512");
    expect(heightMatch?.[1]).toBe("512");
    expect(viewBoxMatch).not.toBeNull();

    const parts = viewBoxMatch![1].trim().split(/\s+/).map(Number);
    expect(parts).toHaveLength(4);
    expect(parts[2]).toBe(parts[3]); // viewBox width === height
  });

  it("app/icon.tsx serves a 192x192 PNG (exact 4x multiple of Google's 48x48 requirement)", () => {
    expect(iconSize).toEqual({ width: 192, height: 192 });
    expect(iconSize.width % 48).toBe(0);
    expect(iconSize.height % 48).toBe(0);
    expect(iconContentType).toBe("image/png");
    const response = Icon();
    expect(response).toBeInstanceOf(Response);
  });

  it("JsonLd escapes '<' characters to prevent script-tag breakout XSS", () => {
    const el = JsonLd({ data: { text: "</script><script>alert(1)</script>" } });
    const html = el.props.dangerouslySetInnerHTML.__html;
    expect(html).not.toContain("</script>");
    expect(html).toContain("\\u003c/script>");
    expect(JSON.parse(html)).toEqual({
      text: "</script><script>alert(1)</script>",
    });
  });

  it("app/manifest.ts declares PNG, SVG, and Apple icons", () => {
    const m = manifest();
    expect(m.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: "/icon",
          sizes: "192x192",
          type: "image/png",
        }),
        expect.objectContaining({
          src: "/icon.svg",
          sizes: "512x512",
          type: "image/svg+xml",
        }),
        expect.objectContaining({
          src: "/apple-icon",
          sizes: "180x180",
          type: "image/png",
        }),
      ]),
    );
  });

  it("proxy.ts matcher excludes all icon, manifest, crawler, and API routes", () => {
    const proxySrc = readProjectFile("proxy.ts");
    const matcherMatch = proxySrc.match(/matcher:\s*\[\s*"([^"]+)"\s*,?\s*\]/);
    expect(matcherMatch).not.toBeNull();

    // Unescape JS string literal backslashes before compiling as RegExp
    const rawPattern = matcherMatch![1].replace(/\\\\/g, "\\");
    const regex = new RegExp(`^${rawPattern}$`);
    const excluded = [
      "/favicon.ico",
      "/llms.txt",
      "/icon",
      "/icon.svg",
      "/icon.png",
      "/apple-icon",
      "/manifest.webmanifest",
      "/robots.txt",
      "/sitemap.xml",
      "/opengraph-image",
      "/twitter-image",
      "/api/auth/session",
      "/_next/static/chunk.js",
    ];
    for (const route of excluded) {
      expect(regex.test(route), `Expected ${route} to bypass proxy.ts`).toBe(
        false,
      );
    }

    const included = [
      "/",
      "/instances",
      "/jobs",
      "/workloads",
      "/pricing",
      "/faq",
      "/auth/login",
    ];
    for (const route of included) {
      expect(regex.test(route), `Expected ${route} to match proxy.ts`).toBe(
        true,
      );
    }
  });

  it("sitemap.ts includes all 10 public routes and excludes private routes", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls).toHaveLength(10);
    const expectedPaths = [
      "",
      "/workloads",
      "/pricing",
      "/guides/what-is-gpu-cloud",
      "/guides/ffmpeg-video-encoding",
      "/guides/blender-3d-rendering",
      "/security",
      "/faq",
      "/privacy",
      "/terms",
    ];
    for (const suffix of expectedPaths) {
      expect(
        urls.some((u) => (suffix === "" ? !u.slice(8).includes("/") : u.endsWith(suffix))),
        `Missing sitemap entry for ${suffix || "/"}`,
      ).toBe(true);
    }

    for (const privatePath of ["/api/", "/instances", "/jobs", "/billing", "/storage", "/monitor", "/auth/"]) {
      expect(urls.some((u) => u.includes(privatePath))).toBe(false);
    }
  });

  it("robots.txt route emits Content-Signal and explicit rules for search and training AI crawlers", async () => {
    const res = robotsGet();
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("Content-Signal: search=yes, ai-input=yes, ai-train=no");
    for (const agent of [
      "*",
      "Googlebot",
      "OAI-SearchBot",
      "Claude-SearchBot",
      "PerplexityBot",
    ]) {
      expect(text).toMatch(
        new RegExp(`User-agent: ${agent === "*" ? "\\*" : agent}[\\s\\S]*?Allow: /`),
      );
    }
    for (const blocked of ["GPTBot", "ClaudeBot", "Google-Extended"]) {
      expect(text).toMatch(
        new RegExp(`User-agent: ${blocked}[\\s\\S]*?Disallow: /`),
      );
    }
    expect(text).toContain("Disallow: /api/");
    expect(text).toMatch(/Sitemap: .+\/sitemap\.xml/);
    expect(text).toContain("Host: ");
  });

  it("app/favicon.ico contains 32x32 and 48x48 entries, layout.tsx declares it, and icon1.svg is gone", () => {
    const ico = fs.readFileSync(path.join(ROOT, "app/favicon.ico"));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(2);
    const sizes = [ico[6], ico[22]].sort((a, b) => a - b);
    expect(sizes).toEqual([32, 48]);
    expect(fs.existsSync(path.join(ROOT, "app/icon1.svg"))).toBe(false);

    const icons = rootMetadata.icons as {
      icon?: Array<{ url: string; sizes?: string; type?: string }>;
      shortcut?: string[];
    };
    expect(icons?.icon).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: "/favicon.ico",
          sizes: "32x32 48x48",
          type: "image/x-icon",
        }),
        expect.objectContaining({
          url: "/icon",
          sizes: "192x192",
          type: "image/png",
        }),
      ]),
    );
    expect(icons?.shortcut).toEqual(["/favicon.ico"]);
  });

  it("all public pages export distinct metadata, canonical paths, and JSON-LD schemas", () => {
    expect(rootMetadata.icons).toBeDefined();
    expect(rootMetadata.alternates?.canonical).toBe("/");
    expect(rootMetadata.robots).toMatchObject({ index: true, follow: true });

    const pages = [
      { meta: workloadsMetadata, canonical: "/workloads", file: "app/workloads/page.tsx", schema: "BreadcrumbList" },
      { meta: pricingMetadata, canonical: "/pricing", file: "app/pricing/page.tsx", schema: "BreadcrumbList" },
      { meta: guideMetadata, canonical: "/guides/what-is-gpu-cloud", file: "app/guides/what-is-gpu-cloud/page.tsx", schema: "TechArticle" },
      { meta: ffmpegGuideMetadata, canonical: "/guides/ffmpeg-video-encoding", file: "app/guides/ffmpeg-video-encoding/page.tsx", schema: "TechArticle" },
      { meta: blenderGuideMetadata, canonical: "/guides/blender-3d-rendering", file: "app/guides/blender-3d-rendering/page.tsx", schema: "TechArticle" },
      { meta: securityMetadata, canonical: "/security", file: "app/security/page.tsx", schema: "BreadcrumbList" },
      { meta: faqMetadata, canonical: "/faq", file: "app/faq/page.tsx", schema: "FAQPage" },
      { meta: privacyMetadata, canonical: "/privacy", file: "app/privacy/page.tsx", schema: "BreadcrumbList" },
      { meta: termsMetadata, canonical: "/terms", file: "app/terms/page.tsx", schema: "BreadcrumbList" },
    ];

    const titles = new Set<string>();
    for (const p of pages) {
      expect(typeof p.meta.title).toBe("string");
      expect(titles.has(p.meta.title as string)).toBe(false);
      titles.add(p.meta.title as string);
      expect(p.meta.description?.length).toBeGreaterThan(30);
      expect(p.meta.alternates?.canonical).toBe(p.canonical);

      const src = readProjectFile(p.file);
      expect(src).toContain("PublicPageShell");
      expect(src).toContain("JsonLd");
      expect(src).toContain(p.schema);
    }

    const homeSrc = readProjectFile("app/page.tsx");
    expect(homeSrc).toContain("Organization");
    expect(homeSrc).toContain("WebSite");
    expect(homeSrc).toContain("SoftwareApplication");
    expect(homeSrc).toContain('href="/workloads"');
    expect(homeSrc).toContain('href="/pricing"');
    expect(homeSrc).toContain('href="/guides/what-is-gpu-cloud"');
    expect(homeSrc).toContain('href="/security"');
    expect(homeSrc).toContain('href="/faq"');

    const notFoundSrc = readProjectFile("app/not-found.tsx");
    expect(notFoundSrc).toContain('href="/workloads"');
    expect(notFoundSrc).toContain('href="/pricing"');
    expect(notFoundSrc).toContain('href="/faq"');
  });
});

describe("Unstaged changes — 50 MiB Single-File Limits & Env Template", () => {
  const prevStorage = process.env.MAX_STORAGE_MB;
  const prevResults = process.env.MAX_RESULTS_MB;

  beforeEach(() => {
    delete process.env.MAX_STORAGE_MB;
    delete process.env.MAX_RESULTS_MB;
  });

  afterEach(() => {
    if (prevStorage !== undefined) process.env.MAX_STORAGE_MB = prevStorage;
    if (prevResults !== undefined) process.env.MAX_RESULTS_MB = prevResults;
  });

  it("enforces 50 MiB default caps across catalog helpers and Zod schemas", () => {
    const fiftyMiB = 50 * 1024 * 1024;
    expect(DEFAULT_MAX_INPUT_MB).toBe(50);
    expect(DEFAULT_MAX_OUTPUT_MB).toBe(50);
    expect(getMaxInputBytes()).toBe(fiftyMiB);
    expect(getMaxOutputBytes()).toBe(fiftyMiB);

    expect(
      JobPresignRequestSchema.safeParse({
        fileName: "clip.mp4",
        contentType: "video/mp4",
        fileSize: fiftyMiB,
        jobType: "video-encoding",
      }).success,
    ).toBe(true);

    expect(
      JobPresignRequestSchema.safeParse({
        fileName: "clip.mp4",
        contentType: "video/mp4",
        fileSize: fiftyMiB + 1,
        jobType: "video-encoding",
      }).success,
    ).toBe(false);

    expect(
      SubmitJobSchema.safeParse({
        jobName: "4K vertical test",
        jobType: "video-encoding",
        fileKey: "uploads/test/video-encoding/clip.mp4",
        fileSize: fiftyMiB + 1,
      }).success,
    ).toBe(false);
  });

  it("aligns SubmitJobForm fallback and .env.vercel.example to 50 MiB and Supabase vars", () => {
    const formSrc = readProjectFile("components/jobs/SubmitJobForm.tsx");
    expect(formSrc).toContain('process.env.NEXT_PUBLIC_MAX_JOB_SIZE || "50"');

    const envSrc = readProjectFile(".env.vercel.example");
    expect(envSrc).toContain("MAX_STORAGE_MB=50");
    expect(envSrc).toContain("MAX_RESULTS_MB=50");
    expect(envSrc).toContain("NEXT_PUBLIC_MAX_JOB_SIZE=50");
    expect(envSrc).toContain("SUPABASE_URL=");
    expect(envSrc).toContain("SUPABASE_UPLOADS_BUCKET=");
    expect(envSrc).toContain("SUPABASE_RESULTS_BUCKET=");
    expect(envSrc).toContain("SUPABASE_GENERAL_BUCKET=");
  });
});

describe("Unstaged changes — Auth JWT Caching, Resilience & Client Guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("jwt callback short-circuits immediately when token.revoked is true", async () => {
    const jwtCb = authOptions.callbacks!.jwt!;
    const token: JWT = {
      id: "u1",
      email: "revoked@example.com",
      name: "Revoked",
      isVerified: true,
      provider: "credentials",
      sessionVersion: 1,
      revoked: true,
    };

    const out = await jwtCb({ token, user: undefined as never, trigger: undefined, account: null });
    expect(out?.revoked).toBe(true);
    expect(mockDbLimit).not.toHaveBeenCalled();
  });

  it("jwt callback caches 3-column lookup within TTL and preserves session on transient DB error", async () => {
    const jwtCb = authOptions.callbacks!.jwt!;
    const freshEmail = `cache-ok-${Date.now()}@example.com`;
    mockDbLimit.mockResolvedValueOnce([
      { id: "uuid-1", isVerified: true, sessionVersion: 2 },
    ]);

    const baseToken: JWT = {
      id: "uuid-1",
      email: freshEmail,
      name: "Tester",
      isVerified: true,
      provider: "credentials",
      sessionVersion: 2,
      revoked: false,
    };

    // First call hits DB; second call hits 30s cache
    const first = await jwtCb({ token: { ...baseToken }, user: undefined as never, trigger: undefined, account: null });
    const second = await jwtCb({ token: { ...baseToken }, user: undefined as never, trigger: undefined, account: null });
    expect(first?.revoked).toBe(false);
    expect(second?.revoked).toBe(false);
    expect(mockDbLimit).toHaveBeenCalledTimes(1);

    // Transient DB error on a different uncached email preserves the signed JWT
    const flakyEmail = `cache-err-${Date.now()}@example.com`;
    mockDbLimit.mockRejectedValueOnce(new Error("NeonDbError: connection reset"));
    const preserved = await jwtCb({
      token: { ...baseToken, email: flakyEmail },
      user: undefined as never,
      trigger: undefined,
      account: null,
    });
    expect(preserved?.revoked).toBe(false);
    expect(preserved?.email).toBe(flakyEmail);

    // Session version mismatch revokes token
    const staleEmail = `cache-stale-${Date.now()}@example.com`;
    mockDbLimit.mockResolvedValueOnce([
      { id: "uuid-2", isVerified: true, sessionVersion: 5 },
    ]);
    const revoked = await jwtCb({
      token: { ...baseToken, email: staleEmail, sessionVersion: 2 },
      user: undefined as never,
      trigger: undefined,
      account: null,
    });
    expect(revoked?.revoked).toBe(true);
  });

  it("jwt callback expires cache after 30s TTL, normalizes email keys, and revokes deleted users", async () => {
    vi.useFakeTimers();
    try {
      const jwtCb = authOptions.callbacks!.jwt!;
      const email = `ttl-test-${Date.now()}@example.com`;
      mockDbLimit.mockResolvedValueOnce([
        { id: "uuid-ttl", isVerified: true, sessionVersion: 1 },
      ]);

      const first = await jwtCb({
        token: {
          id: "uuid-ttl",
          email: email.toUpperCase(),
          name: "TTL",
          isVerified: true,
          provider: "credentials",
          sessionVersion: 1,
          revoked: false,
        },
        user: undefined as never,
        trigger: undefined,
        account: null,
      });
      expect(first?.revoked).toBe(false);
      expect(mockDbLimit).toHaveBeenCalledTimes(1);

      // Different casing inside TTL hits the same normalized cache key
      await vi.advanceTimersByTimeAsync(29_000);
      const cached = await jwtCb({
        token: {
          id: "uuid-ttl",
          email: email.toLowerCase(),
          name: "TTL",
          isVerified: true,
          provider: "credentials",
          sessionVersion: 1,
          revoked: false,
        },
        user: undefined as never,
        trigger: undefined,
        account: null,
      });
      expect(cached?.revoked).toBe(false);
      expect(mockDbLimit).toHaveBeenCalledTimes(1);

      // After TTL expires, DB is queried again; missing user revokes token
      await vi.advanceTimersByTimeAsync(2_000);
      mockDbLimit.mockResolvedValueOnce([]);
      const deleted = await jwtCb({
        token: {
          id: "uuid-ttl",
          email,
          name: "TTL",
          isVerified: true,
          provider: "credentials",
          sessionVersion: 1,
          revoked: false,
        },
        user: undefined as never,
        trigger: undefined,
        account: null,
      });
      expect(deleted?.revoked).toBe(true);
      expect(mockDbLimit).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("client components enforce auth-gated polling, clean sign-out, and serializable error logs", () => {
    const providersSrc = readProjectFile("app/providers.tsx");
    expect(providersSrc).toContain("refetchOnWindowFocus={false}");
    expect(providersSrc).toContain("refetchInterval={0}");

    const topbarSrc = readProjectFile("components/layout/Topbar.tsx");
    expect(topbarSrc).toContain("signOut({ redirect: false })");
    expect(topbarSrc).toContain('window.location.href = "/auth/login"');
    expect(topbarSrc).toContain("signingOut");

    const instancesSrc = readProjectFile("components/instances/InstancesPage.tsx");
    expect(instancesSrc).toContain('status === "authenticated"');
    expect(instancesSrc).toContain("=== 401");

    const jobsSrc = readProjectFile("components/jobs/JobsPage.tsx");
    expect(jobsSrc).toContain('status === "authenticated"');
    expect(jobsSrc).toContain("=== 401");
    expect(jobsSrc).toContain("logger.info(");

    const jobRowSrc = readProjectFile("components/jobs/JobRow.tsx");
    expect(jobRowSrc).toContain("logger.info({ status, msg, jobId: job.id }");
    expect(jobRowSrc).not.toContain('logger.error({ err }, "[JobRow.handleRetry]")');
  });
});
