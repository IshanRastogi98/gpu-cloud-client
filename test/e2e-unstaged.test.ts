import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
const BUILD_ID_PATH = path.join(ROOT, ".next", "BUILD_ID");

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close(() => reject(new Error("Failed to allocate a free port")));
        return;
      }
      const { port } = addr;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForServer(baseUrl: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/robots.txt`, { redirect: "manual" });
      if (res.status === 200) return;
      lastError = new Error(`Unexpected status ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(
    `Next.js server did not become ready at ${baseUrl} within ${timeoutMs}ms: ${String(lastError)}`,
  );
}

function extractJsonLdBlocks(html: string): Record<string, unknown>[] {
  const regex =
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  const blocks: Record<string, unknown>[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const raw = match[1].trim();
    blocks.push(JSON.parse(raw) as Record<string, unknown>);
  }
  return blocks;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? match[1].trim() : null;
}

function extractCanonical(html: string): string | null {
  const match =
    html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i) ??
    html.match(/<link[^>]*href="([^"]+)"[^>]*rel="canonical"/i);
  return match ? match[1] : null;
}

describe("E2E HTTP — All unstaged changes against production Next.js server", () => {
  let serverProc: ChildProcess | null = null;
  let baseUrl = "";
  let stderrOutput = "";

  beforeAll(async () => {
    if (!fs.existsSync(BUILD_ID_PATH)) {
      throw new Error(
        "Missing .next/BUILD_ID. Run `npm run build` in gpu-cloud-client before E2E tests.",
      );
    }

    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;

    serverProc = spawn(
      process.execPath,
      [NEXT_BIN, "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: ROOT,
        env: {
          ...process.env,
          NODE_ENV: "production",
          NEXT_TELEMETRY_DISABLED: "1",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    serverProc.stderr?.on("data", (chunk: Buffer) => {
      stderrOutput += chunk.toString("utf8");
    });

    await waitForServer(baseUrl);
  }, 45_000);

  afterAll(async () => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill("SIGTERM");
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (serverProc && !serverProc.killed) {
            serverProc.kill("SIGKILL");
          }
          resolve();
        }, 5_000);
        serverProc?.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    if (stderrOutput.includes("Unhandled")) {
      throw new Error(`Server logged unhandled error:\n${stderrOutput}`);
    }
  });

  const PUBLIC_PAGES = [
    { path: "/", canonicalSuffix: "/", schemaTypes: ["Organization", "WebSite", "SoftwareApplication"] },
    { path: "/workloads", canonicalSuffix: "/workloads", schemaTypes: ["BreadcrumbList"] },
    { path: "/pricing", canonicalSuffix: "/pricing", schemaTypes: ["BreadcrumbList"] },
    { path: "/guides/what-is-gpu-cloud", canonicalSuffix: "/guides/what-is-gpu-cloud", schemaTypes: ["TechArticle", "BreadcrumbList"] },
    { path: "/guides/ffmpeg-video-encoding", canonicalSuffix: "/guides/ffmpeg-video-encoding", schemaTypes: ["TechArticle", "BreadcrumbList"] },
    { path: "/guides/blender-3d-rendering", canonicalSuffix: "/guides/blender-3d-rendering", schemaTypes: ["TechArticle", "BreadcrumbList"] },
    { path: "/security", canonicalSuffix: "/security", schemaTypes: ["BreadcrumbList"] },
    { path: "/faq", canonicalSuffix: "/faq", schemaTypes: ["FAQPage", "BreadcrumbList"] },
    { path: "/privacy", canonicalSuffix: "/privacy", schemaTypes: ["BreadcrumbList"] },
    { path: "/terms", canonicalSuffix: "/terms", schemaTypes: ["BreadcrumbList"] },
  ] as const;

  it("serves all 10 public routes with 200, unique titles, canonical links, OpenGraph, and valid JSON-LD", async () => {
    const seenTitles = new Set<string>();

    for (const page of PUBLIC_PAGES) {
      const res = await fetch(`${baseUrl}${page.path}`, { redirect: "manual" });
      expect(res.status, `Expected 200 for ${page.path}`).toBe(200);

      const contentType = res.headers.get("content-type") ?? "";
      expect(contentType).toContain("text/html");

      const html = await res.text();
      const title = extractTitle(html);
      expect(title, `Missing <title> on ${page.path}`).toBeTruthy();
      expect(seenTitles.has(title!), `Duplicate <title> "${title}" on ${page.path}`).toBe(false);
      seenTitles.add(title!);

      const canonical = extractCanonical(html);
      expect(canonical, `Missing canonical link on ${page.path}`).toBeTruthy();
      const canonicalUrl = new URL(canonical!);
      expect(
        canonicalUrl.pathname,
        `Expected canonical pathname on ${page.path} to be ${page.canonicalSuffix}, got ${canonicalUrl.pathname}`,
      ).toBe(page.canonicalSuffix);

      // Meta description & favicon declarations from root layout
      expect(html).toContain('name="description"');
      expect(html).toContain('property="og:title"');
      expect(html).toContain("/icon");
      expect(html).toContain("/icon.svg");
      expect(html).toContain("/apple-icon");

      // Parse every JSON-LD block and verify expected schema types
      const jsonLdBlocks = extractJsonLdBlocks(html);
      expect(jsonLdBlocks.length, `Missing JSON-LD on ${page.path}`).toBeGreaterThan(0);

      const foundTypes = new Set<string>();
      for (const block of jsonLdBlocks) {
        expect(block["@context"]).toBe("https://schema.org");
        if (typeof block["@type"] === "string") {
          foundTypes.add(block["@type"]);
        }
        if (Array.isArray(block["@graph"])) {
          for (const node of block["@graph"] as Record<string, unknown>[]) {
            if (typeof node["@type"] === "string") {
              foundTypes.add(node["@type"]);
            }
          }
        }
      }

      for (const expectedType of page.schemaTypes) {
        expect(
          foundTypes.has(expectedType),
          `Expected JSON-LD @type="${expectedType}" on ${page.path}, found [${[...foundTypes].join(", ")}]`,
        ).toBe(true);
      }
    }
  });

  it("renders expected content, nav links, limits, Link header, Vary: Accept, and structured FAQ/article details", async () => {
    const homeRes = await fetch(`${baseUrl}/`, {
      headers: { Accept: "text/html" },
    });
    expect(homeRes.headers.get("link")).toContain(
      '</llms.txt>; rel="describedby"; type="text/plain"',
    );
    expect(homeRes.headers.get("vary") ?? "").toContain("Accept");
    const homeHtml = await homeRes.text();
    expect(homeHtml).toContain('href="/favicon.ico"');
    expect(homeHtml).toContain("On-demand GPU compute.");
    expect(homeHtml).toContain("JupyterLab");
    expect(homeHtml).toContain("FFmpeg");
    expect(homeHtml).toContain("Blender");
    expect(homeHtml).toContain("Live Compute Nodes");
    for (const href of [
      "/workloads",
      "/pricing",
      "/guides/what-is-gpu-cloud",
      "/security",
      "/faq",
    ]) {
      expect(homeHtml, `Home page missing link to ${href}`).toContain(`href="${href}"`);
    }

    const pricingHtml = await (await fetch(`${baseUrl}/pricing`)).text();
    expect(pricingHtml).toContain("50");
    expect(pricingHtml).toContain("MiB");
    expect(pricingHtml).toContain("5 MiB");
    expect(pricingHtml).toContain("4096");

    const workloadsHtml = await (await fetch(`${baseUrl}/workloads`)).text();
    expect(workloadsHtml).toContain("Interactive JupyterLab");
    expect(workloadsHtml).toContain("Video Encoding (FFmpeg)");
    expect(workloadsHtml).toContain("3D Rendering (Blender)");
    expect(workloadsHtml).toContain("--disable-autoexec");

    const securityHtml = await (await fetch(`${baseUrl}/security`)).text();
    expect(securityHtml).toContain("Zero Database Access on Hosts");
    expect(securityHtml).toContain("Sandboxed Batch Containers");
    expect(securityHtml).toContain("Tenant-Scoped Signed Storage");
    expect(securityHtml).toContain("Interactive Network Egress Firewall");

    const guideHtml = await (await fetch(`${baseUrl}/guides/what-is-gpu-cloud`)).text();
    expect(guideHtml).toContain("What is a GPU cloud?");
    expect(guideHtml).toContain("Why container isolation matters");

    const faqHtml = await (await fetch(`${baseUrl}/faq`)).text();
    const faqJsonLd = extractJsonLdBlocks(faqHtml).find((b) => b["@type"] === "FAQPage");
    expect(faqJsonLd).toBeDefined();
    expect(Array.isArray(faqJsonLd?.mainEntity)).toBe(true);
    expect((faqJsonLd?.mainEntity as unknown[]).length).toBe(10);

    const privacyHtml = await (await fetch(`${baseUrl}/privacy`)).text();
    expect(privacyHtml).toContain("Main navigation");
    expect(privacyHtml).toContain("Privacy Policy");

    const termsHtml = await (await fetch(`${baseUrl}/terms`)).text();
    expect(termsHtml).toContain("Main navigation");
    expect(termsHtml).toContain("Terms of Service");
  });

  it("renders custom 404 page with navigation links for unknown routes", async () => {
    const res = await fetch(`${baseUrl}/definitely-does-not-exist-e2e-check`, {
      redirect: "manual",
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    for (const href of [
      "/",
      "/instances",
      "/workloads",
      "/pricing",
      "/guides/what-is-gpu-cloud",
      "/security",
      "/faq",
    ]) {
      expect(html, `404 page missing link to ${href}`).toContain(`href="${href}"`);
    }
  });

  it("serves robots.txt (with Content-Signal), llms.txt, markdown negotiation, sitemap.xml, and manifest.webmanifest without auth redirects", async () => {
    const robotsRes = await fetch(`${baseUrl}/robots.txt`, { redirect: "manual" });
    expect(robotsRes.status).toBe(200);
    const robotsText = await robotsRes.text();
    expect(robotsText).toContain("User-agent: *");
    expect(robotsText).toContain("Content-Signal: search=yes, ai-input=yes, ai-train=no");
    expect(robotsText).toContain("User-agent: OAI-SearchBot");
    expect(robotsText).toContain("User-agent: Claude-SearchBot");
    expect(robotsText).toContain("User-agent: PerplexityBot");
    expect(robotsText).toMatch(/User-agent: GPTBot[\s\S]*?Disallow: \//);
    expect(robotsText).toMatch(/User-agent: ClaudeBot[\s\S]*?Disallow: \//);
    expect(robotsText).toMatch(/User-agent: Google-Extended[\s\S]*?Disallow: \//);
    expect(robotsText).toContain("Disallow: /api/");
    expect(robotsText).toContain("Disallow: /instances");
    expect(robotsText).toContain("Disallow: /jobs");
    expect(robotsText).toContain("Sitemap:");
    expect(robotsText).toContain("Host:");

    const mdRes = await fetch(`${baseUrl}/`, {
      headers: { Accept: "text/markdown" },
      redirect: "manual",
    });
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("content-type") ?? "").toContain("text/markdown");
    expect(mdRes.headers.get("vary") ?? "").toContain("Accept");
    const mdText = await mdRes.text();
    expect(mdText).toContain("# GPUCloud");
    expect(mdText).toContain("https://gpu-cloud-pi.vercel.app/workloads");

    const llmsRes = await fetch(`${baseUrl}/llms.txt`, { redirect: "manual" });
    expect(llmsRes.status).toBe(200);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain("# GPUCloud");
    expect(llmsText).toContain("https://gpu-cloud-pi.vercel.app/workloads");

    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`, { redirect: "manual" });
    expect(sitemapRes.status).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("<urlset");
    for (const route of [
      "/workloads",
      "/pricing",
      "/guides/what-is-gpu-cloud",
      "/guides/ffmpeg-video-encoding",
      "/guides/blender-3d-rendering",
      "/security",
      "/faq",
      "/privacy",
      "/terms",
    ]) {
      expect(sitemapXml, `sitemap.xml missing ${route}`).toContain(route);
    }
    for (const priv of ["/api/", "/instances", "/jobs", "/billing", "/storage", "/auth/"]) {
      expect(sitemapXml, `sitemap.xml leaked private path ${priv}`).not.toContain(priv);
    }

    const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`, {
      redirect: "manual",
    });
    expect(manifestRes.status).toBe(200);
    const manifestJson = (await manifestRes.json()) as {
      icons: Array<{ src: string; sizes?: string; type?: string }>;
    };
    expect(manifestJson.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icon", sizes: "192x192", type: "image/png" }),
        expect.objectContaining({ src: "/icon.svg", sizes: "512x512", type: "image/svg+xml" }),
        expect.objectContaining({ src: "/apple-icon", sizes: "180x180", type: "image/png" }),
      ]),
    );
  });

  it("serves valid PNG and square SVG icons directly without auth redirect", async () => {
    const iconRes = await fetch(`${baseUrl}/icon`, { redirect: "manual" });
    expect(iconRes.status).toBe(200);
    expect(iconRes.headers.get("content-type")).toContain("image/png");
    const iconBuf = Buffer.from(await iconRes.arrayBuffer());
    expect(iconBuf.length).toBeGreaterThan(100);
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    expect(iconBuf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

    const appleIconRes = await fetch(`${baseUrl}/apple-icon`, { redirect: "manual" });
    expect(appleIconRes.status).toBe(200);
    expect(appleIconRes.headers.get("content-type")).toContain("image/png");
    const appleBuf = Buffer.from(await appleIconRes.arrayBuffer());
    expect(appleBuf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

    const svgRes = await fetch(`${baseUrl}/icon.svg`, { redirect: "manual" });
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get("content-type")).toContain("image/svg+xml");
    const svgText = await svgRes.text();
    expect(svgText).toContain('width="512"');
    expect(svgText).toContain('height="512"');
    expect(svgText).toContain('viewBox="495 75 930 930"');
  });

  it("keeps protected routes redirecting to login and protected APIs returning 401", async () => {
    for (const privRoute of ["/instances", "/jobs", "/billing", "/storage", "/workspace-guides"]) {
      const res = await fetch(`${baseUrl}${privRoute}`, { redirect: "manual" });
      expect(
        res.status === 307 || res.status === 302,
        `Expected redirect for unauthenticated ${privRoute}, got ${res.status}`,
      ).toBe(true);
      const location = res.headers.get("location") ?? "";
      expect(location, `Expected login redirect for ${privRoute}, got ${location}`).toContain(
        "/auth/login",
      );
    }

    for (const apiRoute of ["/api/jobs/my", "/api/containers", "/api/gpu/available"]) {
      const res = await fetch(`${baseUrl}${apiRoute}`, { redirect: "manual" });
      expect(res.status, `Expected 401 for unauthenticated ${apiRoute}`).toBe(401);
    }
  });
});
