import { describe, it, expect, afterAll } from "vitest";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { AxiosError, AxiosHeaders } from "axios";
import {
  mintScopedToken,
  verifyHostToken,
  verifyHostTokenWithNonce,
} from "@/lib/jwt";
import { serializeApiError, formatApiError } from "@/lib/logger";
import { isValidTunnelUrl } from "@/lib/host-proxy";
import { POST as webhookPost } from "@/app/api/payments/webhook/route";
import { clearMemoryRateLimits } from "@/lib/redis";
import { db } from "@/lib/db";
import { usedJtis } from "@/drizzle/schema";
import { inArray } from "drizzle-orm";

const createdJtis: string[] = [];

describe("jwt auth, nonces, error redaction & webhook HMAC (F1, F9, F14, F16)", () => {
  afterAll(async () => {
    if (createdJtis.length > 0) {
      await db.delete(usedJtis).where(inArray(usedJtis.jti, createdJtis));
    }
  });

  it("1. rejects raw AGENT_SECRET and cross-directional tokens (F1)", () => {
    const rawReq = new Request("http://localhost/api/host/register", {
      headers: { authorization: `Bearer ${process.env.AGENT_SECRET}` },
    });
    expect(verifyHostToken(rawReq, "/api/host/register")).toBe(false);

    // Client-minted token (iss=gpu-cloud-client, aud=gpu-cloud-host) MUST fail verifyHostToken
    const clientToken = mintScopedToken("host", "/api/host/register");
    const wrongDirReq = new Request("http://localhost/api/host/register", {
      headers: { authorization: `Bearer ${clientToken}` },
    });
    expect(verifyHostToken(wrongDirReq, "/api/host/register")).toBe(false);

    // Host-minted token (iss=gpu-cloud-host, aud=gpu-cloud-client) MUST succeed
    const hostToken = jwt.sign(
      {
        iss: "gpu-cloud-host",
        aud: "gpu-cloud-client",
        sub: "host",
        act: "/api/host/register",
        jti: crypto.randomUUID(),
      },
      process.env.AGENT_SECRET!,
      { algorithm: "HS256", expiresIn: 60, keyid: "v2" },
    );
    const validReq = new Request("http://localhost/api/host/register", {
      headers: { authorization: `Bearer ${hostToken}` },
    });
    expect(verifyHostToken(validReq, "/api/host/register")).toBe(true);
  });

  it("2. supports kid rotation with AGENT_SECRET_V1 and AGENT_SECRET_V2 (F1)", () => {
    const prevV2 = process.env.AGENT_SECRET_V2;
    const prevV1 = process.env.AGENT_SECRET_V1;
    process.env.AGENT_SECRET_V2 = "v2_secret_material_minimum_32_characters_long";
    process.env.AGENT_SECRET_V1 = "v1_secret_material_minimum_32_characters_long";

    try {
      const legacySigned = jwt.sign(
        {
          iss: "gpu-cloud-host",
          aud: "gpu-cloud-client",
          sub: "host",
          act: "/api/host/heartbeat",
          jti: crypto.randomUUID(),
        },
        process.env.AGENT_SECRET_V1,
        { algorithm: "HS256", expiresIn: 60, keyid: "v1" },
      );

      const req = new Request("http://localhost/api/host/heartbeat", {
        headers: { authorization: `Bearer ${legacySigned}` },
      });
      expect(verifyHostToken(req, "/api/host/heartbeat")).toBe(true);
    } finally {
      process.env.AGENT_SECRET_V2 = prevV2;
      process.env.AGENT_SECRET_V1 = prevV1;
    }
  });

  it("3. rejects replayed host jti nonces via used_jtis table (F9)", async () => {
    const jti = crypto.randomUUID();
    createdJtis.push(jti);

    const token = jwt.sign(
      {
        iss: "gpu-cloud-host",
        aud: "gpu-cloud-client",
        sub: "host",
        act: "/api/internal/host/drain",
        jti,
      },
      process.env.AGENT_SECRET!,
      { algorithm: "HS256", expiresIn: 60 },
    );

    const firstReq = new Request("http://localhost/api/internal/host/drain", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
    });
    const replayReq = new Request("http://localhost/api/internal/host/drain", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
    });

    expect(
      await verifyHostTokenWithNonce(firstReq, "/api/internal/host/drain"),
    ).toBe(true);
    expect(
      await verifyHostTokenWithNonce(replayReq, "/api/internal/host/drain"),
    ).toBe(false);
  });

  it("4. Axios error serialization strips Authorization headers and secrets (F16)", () => {
    const secret = "super_secret_bearer_token_do_not_leak";
    const headers = new AxiosHeaders({ Authorization: `Bearer ${secret}` });
    const config = {
      url: "https://host.trycloudflare.com/containers/launch?debug=1",
      method: "post",
      headers,
    };
    const axiosErr = new AxiosError(
      "Request failed",
      "ECONNABORTED",
      config as never,
      {},
      {
        status: 502,
        statusText: "Bad Gateway",
        headers: {},
        config: config as never,
        data: {},
      },
    );

    const serialized = JSON.stringify(serializeApiError(axiosErr));
    const formatted = JSON.stringify(
      formatApiError(
        new Request("http://localhost/api/containers/launch?foo=bar"),
        axiosErr,
      ),
    );

    expect(serialized).not.toContain(secret);
    expect(serialized).not.toContain("Authorization");
    expect(serialized).not.toContain("debug=1");
    expect(formatted).not.toContain(secret);
    expect(formatted).not.toContain("foo=bar");
  });

  it("5. tunnel domain allowlist accepts valid trycloudflare URLs and rejects arbitrary domains (F14)", () => {
    expect(isValidTunnelUrl("https://cool-gpu-node-42.trycloudflare.com")).toBe(
      true,
    );
    expect(isValidTunnelUrl("https://evil.example.com")).toBe(false);
    expect(isValidTunnelUrl("http://cool-gpu-node-42.trycloudflare.com")).toBe(
      false,
    );
    expect(
      isValidTunnelUrl("https://cool-gpu-node-42.trycloudflare.com/path"),
    ).toBe(false);
  });

  it("6. Razorpay webhook verifies HMAC before rate limiting invalid probes (F9)", async () => {
    clearMemoryRateLimits();
    process.env.RAZORPAY_WEBHOOK_SECRET =
      process.env.RAZORPAY_WEBHOOK_SECRET || "test_webhook_secret_1234567890";

    const body = JSON.stringify({ event: "unhandled.test.event" });
    const validSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(body)
      .digest("hex");

    // 15 valid deliveries from same IP should NEVER be rate limited
    for (let i = 0; i < 15; i++) {
      const res = await webhookPost(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: {
            "x-forwarded-for": "198.51.100.5",
            "x-razorpay-signature": validSig,
          },
          body,
        }),
      );
      expect(res.status).toBe(200);
    }

    // Invalid HMAC probes get throttled after 10 attempts
    let lastStatus = 401;
    for (let i = 0; i < 12; i++) {
      const res = await webhookPost(
        new Request("http://localhost/api/payments/webhook", {
          method: "POST",
          headers: {
            "x-forwarded-for": "198.51.100.5",
            "x-razorpay-signature": "bad_signature",
          },
          body,
        }),
      );
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});

