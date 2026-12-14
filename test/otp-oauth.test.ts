import { describe, it, expect, beforeAll, afterAll } from "vitest";
import crypto from "crypto";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { createVerifyCode } from "@/lib/crypto";
import { createOAuthUser, revokeUserSessions, getUserByEmail } from "@/lib/user";
import { POST as verifyPost } from "@/app/api/auth/verify/route";
import { EmailNotVerifiedError } from "@/app/api/auth/[...nextauth]/options";

const otpEmail = `test-otp-${crypto.randomUUID()}@example.com`;
const oauthEmail = `test-oauth-${crypto.randomUUID()}@example.com`;

describe("OTP lockout, OAuth claiming & NextAuth error codes (F7, F20, F21)", () => {
  beforeAll(async () => {
    await db.insert(users).values([
      {
        name: "OTP User",
        email: otpEmail,
        provider: "credentials",
        isVerified: false,
        verifyCode: "654321",
        verifyCodeExpiry: new Date(Date.now() + 15 * 60 * 1000),
        verifyCodeAttempts: 0,
      },
      {
        name: "Prehijacked User",
        email: oauthEmail,
        password: "attacker_password_hash",
        provider: "credentials",
        isVerified: false,
        verifyCode: "111222",
        verifyCodeExpiry: new Date(Date.now() + 15 * 60 * 1000),
        verifyCodeAttempts: 0,
      },
    ]);
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, otpEmail));
    await db.delete(users).where(eq(users.email, oauthEmail));
  });

  it("1. createVerifyCode generates cryptographic 6-digit codes", () => {
    for (let i = 0; i < 20; i++) {
      const code = createVerifyCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it("2. parallel OTP guesses lock out strictly after 5 attempts with 403 (F7)", async () => {
    const responses = await Promise.all(
      Array.from({ length: 12 }, (_, idx) =>
        verifyPost(
          new Request("http://localhost/api/auth/verify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              email: otpEmail,
              code: String(100000 + idx),
            }),
          }),
        ),
      ),
    );

    const statuses = responses.map((r) => r.status);
    expect(statuses.filter((s) => s === 400)).toHaveLength(5);
    expect(statuses.filter((s) => s === 403)).toHaveLength(7);

    // Even sending the right code after lockout must be rejected with 403
    const lockedOut = await verifyPost(
      new Request("http://localhost/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: otpEmail, code: "654321" }),
      }),
    );
    expect(lockedOut.status).toBe(403);
  });

  it("3. OAuth claiming requires emailVerified=true and wipes pre-registered credentials (F7)", async () => {
    await expect(
      createOAuthUser({
        name: "Real Owner",
        email: oauthEmail,
        provider: "google",
        emailVerified: false,
      }),
    ).rejects.toThrow("OAUTH_EMAIL_NOT_VERIFIED");

    const claimed = await createOAuthUser({
      name: "Real Owner",
      email: oauthEmail,
      provider: "google",
      emailVerified: true,
    });
    expect(claimed.isVerified).toBe(true);
    expect(claimed.password).toBeNull();
    expect(claimed.provider).toBe("google");
  });

  it("4. EmailNotVerifiedError exposes EMAIL_NOT_VERIFIED code & sessionVersion revokes (F20)", async () => {
    const err = new EmailNotVerifiedError();
    expect(err.code).toBe("EMAIL_NOT_VERIFIED");

    const before = await getUserByEmail(oauthEmail);
    await revokeUserSessions(oauthEmail);
    const after = await getUserByEmail(oauthEmail);
    expect(after!.sessionVersion).toBe(before!.sessionVersion + 1);
  });
});

