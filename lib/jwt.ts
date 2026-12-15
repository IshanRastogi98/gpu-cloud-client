import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { db } from "@/lib/db";
import { usedJtis } from "@/drizzle/schema";

const MIN_SECRET_LENGTH = 32;

function getSigningCredentials(): { secret: string; kid: string } {
  const v2 = process.env.AGENT_SECRET_V2;
  const current = process.env.AGENT_SECRET;
  const secret = v2 || current;

  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      "FATAL: AGENT_SECRET must be set and at least 32 characters long.",
    );
  }

  return {
    secret,
    kid: v2 ? "v2" : (process.env.AGENT_SECRET_KID ?? "v2"),
  };
}

function getVerificationSecrets(): string[] {
  const candidates = [
    process.env.AGENT_SECRET_V2,
    process.env.AGENT_SECRET,
    process.env.AGENT_SECRET_V1,
  ].filter((s): s is string => typeof s === "string" && s.length >= MIN_SECRET_LENGTH);

  const unique = Array.from(new Set(candidates));
  if (unique.length === 0) {
    throw new Error(
      "FATAL: AGENT_SECRET must be set and at least 32 characters long.",
    );
  }
  return unique;
}

function verifyWithRotation(
  token: string,
  expectedAudience: string,
  expectedIssuer: string,
): jwt.JwtPayload | null {
  const secrets = getVerificationSecrets();
  const decoded = jwt.decode(token, { complete: true });
  const kid =
    decoded && typeof decoded === "object" && "header" in decoded
      ? (decoded.header as { kid?: string }).kid
      : undefined;

  // Prefer matching kid slot first when provided, then fall back across active keys
  const orderedSecrets =
    kid === "v1" && process.env.AGENT_SECRET_V1
      ? [
          process.env.AGENT_SECRET_V1,
          ...secrets.filter((s) => s !== process.env.AGENT_SECRET_V1),
        ]
      : secrets;

  for (const secret of orderedSecrets) {
    try {
      return jwt.verify(token, secret, {
        algorithms: ["HS256"],
        audience: expectedAudience,
        issuer: expectedIssuer,
      }) as jwt.JwtPayload;
    } catch {
      // Try next key in rotation ring
    }
  }
  return null;
}

export function mintScopedToken(
  containerId: string | null,
  action: string,
  ttlSeconds = 60,
): string {
  const { secret, kid } = getSigningCredentials();
  return jwt.sign(
    {
      iss: "gpu-cloud-client",
      aud: "gpu-cloud-host",
      sub: containerId || "none",
      act: action.split("?")[0],
      jti: randomUUID(),
    },
    secret,
    {
      algorithm: "HS256",
      expiresIn: ttlSeconds,
      keyid: kid,
    },
  );
}

export function verifyScopedToken(
  req: Request,
  expectedSubject: string,
  expectedAction: string,
): boolean {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) return false;

    const token = authHeader.slice(7);
    const payload = verifyWithRotation(
      token,
      "gpu-cloud-client",
      "gpu-cloud-host",
    );
    if (!payload) return false;

    if (payload.sub === "none" || !payload.sub) return false;
    if (String(payload.sub) !== expectedSubject) return false;

    const cleanExpected = expectedAction.split("?")[0];
    const cleanActual = String(payload.act ?? "").split("?")[0];
    return cleanActual === cleanExpected;
  } catch {
    return false;
  }
}

export function extractVerifiedHostPayload(
  req: Request,
  expectedAction: string,
): jwt.JwtPayload | null {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;

    const token = authHeader.slice(7);
    const payload = verifyWithRotation(
      token,
      "gpu-cloud-client",
      "gpu-cloud-host",
    );
    if (!payload) return null;

    if (payload.sub !== "host") return null;

    const normalize = (act: string) =>
      act.split("?")[0].replace(/\/\d+/g, "/:id");

    if (normalize(String(payload.act ?? "")) !== normalize(expectedAction)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export interface HostAuthResult {
  ok: boolean;
  hostId: number;
}

function resolveHostIdFromPayload(payload: jwt.JwtPayload): number | null {
  const raw = payload.hostId ?? 1;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function verifyHostTokenWithIdentity(
  req: Request,
  expectedAction: string,
): HostAuthResult {
  const payload = extractVerifiedHostPayload(req, expectedAction);
  if (!payload) return { ok: false, hostId: 0 };
  const hostId = resolveHostIdFromPayload(payload);
  if (!hostId) return { ok: false, hostId: 0 };
  return { ok: true, hostId };
}

export function verifyHostToken(req: Request, expectedAction: string): boolean {
  return verifyHostTokenWithIdentity(req, expectedAction).ok;
}

/**
 * Verifies a directional host JWT AND consumes its `jti` nonce in `used_jtis`
 * to prevent replay attacks on non-idempotent POST endpoints.
 */
export async function verifyHostTokenWithNonceIdentity(
  req: Request,
  expectedAction: string,
): Promise<HostAuthResult> {
  const payload = extractVerifiedHostPayload(req, expectedAction);
  if (!payload || typeof payload.jti !== "string" || payload.jti.length === 0) {
    return { ok: false, hostId: 0 };
  }
  const hostId = resolveHostIdFromPayload(payload);
  if (!hostId) return { ok: false, hostId: 0 };

  const expiresAt =
    typeof payload.exp === "number"
      ? new Date(payload.exp * 1000)
      : new Date(Date.now() + 5 * 60 * 1000);

  const inserted = await db
    .insert(usedJtis)
    .values({ jti: payload.jti, expiresAt })
    .onConflictDoNothing({ target: usedJtis.jti })
    .returning({ jti: usedJtis.jti });

  return inserted.length > 0 ? { ok: true, hostId } : { ok: false, hostId: 0 };
}

export async function verifyHostTokenWithNonce(
  req: Request,
  expectedAction: string,
): Promise<boolean> {
  return (await verifyHostTokenWithNonceIdentity(req, expectedAction)).ok;
}

export async function verifyScopedTokenWithNonce(
  req: Request,
  expectedSubject: string,
  expectedAction: string,
): Promise<boolean> {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) return false;

    const token = authHeader.slice(7);
    const payload = verifyWithRotation(
      token,
      "gpu-cloud-client",
      "gpu-cloud-host",
    );
    if (!payload) return false;
    if (payload.sub === "none" || !payload.sub) return false;
    if (String(payload.sub) !== expectedSubject) return false;

    const cleanExpected = expectedAction.split("?")[0];
    const cleanActual = String(payload.act ?? "").split("?")[0];
    if (cleanActual !== cleanExpected) return false;
    if (typeof payload.jti !== "string" || payload.jti.length === 0) {
      return false;
    }

    const expiresAt =
      typeof payload.exp === "number"
        ? new Date(payload.exp * 1000)
        : new Date(Date.now() + 5 * 60 * 1000);

    const inserted = await db
      .insert(usedJtis)
      .values({ jti: payload.jti, expiresAt })
      .onConflictDoNothing({ target: usedJtis.jti })
      .returning({ jti: usedJtis.jti });

    return inserted.length > 0;
  } catch {
    return false;
  }
}
