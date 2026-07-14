import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";

export function mintScopedToken(
  containerId: string | null,
  action: string,
  ttlSeconds = 60,
) {
  if (!process.env.AGENT_SECRET) {
    throw new Error("AGENT_SECRET is missing");
  }

  return jwt.sign(
    {
      sub: containerId || "none", // If action doesn't require a specific container yet (like launch)
      act: action,
      jti: randomUUID(),
    },
    process.env.AGENT_SECRET,
    { algorithm: "HS256", expiresIn: ttlSeconds },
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

    const token = authHeader.split(" ")[1];
    const payload = jwt.verify(token, process.env.AGENT_SECRET!, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;

    // Required: exact action match
    if (payload.act !== expectedAction) return false;

    // Required: token must be bound to a real subject
    if (payload.sub === "none" || payload.sub === null) return false;

    // Required: the subject must match the one we expect
    if (String(payload.sub) !== expectedSubject) return false;

    return true;
  } catch (err) {
    return false;
  }
}

export function verifyHostToken(req: Request, expectedAction: string): boolean {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) return false;

    const token = authHeader.split(" ")[1];
    const payload = jwt.verify(token, process.env.AGENT_SECRET!, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;

    if (payload.act !== expectedAction) return false;
    if (payload.sub !== "host") return false;

    return true;
  } catch (err) {
    return false;
  }
}
