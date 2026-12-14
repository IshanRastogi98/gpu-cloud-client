import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq, sql } from "drizzle-orm";

export type DbUser = typeof users.$inferSelect;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function getUserByEmail(email: string): Promise<DbUser | null> {
  const normalized = normalizeEmail(email);
  const rows = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalized}`)
    .limit(1);
  return rows[0] ?? null;
}

export async function getUserById(id: string): Promise<DbUser | null> {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createUser(data: {
  name: string;
  email: string;
  password: string;
  verifyCode: string;
  verifyCodeExpiry: Date;
}): Promise<DbUser> {
  const normalizedEmail = normalizeEmail(data.email);
  const rows = await db
    .insert(users)
    .values({
      name: data.name,
      email: normalizedEmail,
      password: data.password,
      provider: "credentials",
      verifyCode: data.verifyCode,
      verifyCodeExpiry: data.verifyCodeExpiry,
      verifyCodeAttempts: 0,
    })
    .returning();
  return rows[0];
}

export async function createOAuthUser(data: {
  name: string;
  email: string;
  provider: string;
  emailVerified: boolean;
}): Promise<DbUser> {
  const normalizedEmail = normalizeEmail(data.email);
  const existing = await getUserByEmail(normalizedEmail);

  if (existing) {
    // Only allow claiming an unverified credentials account when OAuth provider confirms email ownership (F7)
    if (existing.provider === "credentials" && !existing.isVerified) {
      if (!data.emailVerified) {
        throw new Error("OAUTH_EMAIL_NOT_VERIFIED");
      }
      const [claimed] = await db
        .update(users)
        .set({
          name: data.name,
          password: null,
          provider: data.provider,
          isVerified: true,
          verifyCode: null,
          verifyCodeExpiry: null,
          verifyCodeAttempts: 0,
          sessionVersion: sql`${users.sessionVersion} + 1`,
        })
        .where(eq(users.email, existing.email))
        .returning();
      return claimed;
    }

    if (!existing.isVerified) {
      if (!data.emailVerified) {
        throw new Error("OAUTH_EMAIL_NOT_VERIFIED");
      }
      const [updated] = await db
        .update(users)
        .set({ isVerified: true })
        .where(eq(users.email, existing.email))
        .returning();
      return updated;
    }

    return existing;
  }

  if (!data.emailVerified) {
    throw new Error("OAUTH_EMAIL_NOT_VERIFIED");
  }

  const rows = await db
    .insert(users)
    .values({
      name: data.name,
      email: normalizedEmail,
      password: null,
      provider: data.provider,
      isVerified: true,
      verifyCode: null,
      verifyCodeExpiry: null,
      verifyCodeAttempts: 0,
    })
    .returning();
  return rows[0];
}

export async function updateVerificationCodeUserEmail(
  user: DbUser,
  verifyCode: string,
  verifyCodeExpiry: Date,
): Promise<boolean> {
  // Preserve verifyCodeAttempts across resends to prevent brute-force counter resets (F7)
  await db
    .update(users)
    .set({ verifyCode, verifyCodeExpiry, isVerified: false })
    .where(eq(users.email, user.email));
  return true;
}

export async function revokeUserSessions(email: string): Promise<void> {
  const normalizedEmail = normalizeEmail(email);
  await db
    .update(users)
    .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(sql`lower(${users.email}) = ${normalizedEmail}`);
}
