import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";

export type DbUser = typeof users.$inferSelect;

export async function getUserByEmail(email: string): Promise<DbUser | null> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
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
  const rows = await db
    .insert(users)
    .values({
      name: data.name,
      email: data.email,
      password: data.password,
      provider: "credentials",
      verifyCode: data.verifyCode,
      verifyCodeExpiry: data.verifyCodeExpiry,
    })
    .returning();
  return rows[0];
}

export async function createOAuthUser(data: {
  name: string;
  email: string;
  provider: string;
}): Promise<DbUser> {
  const existing = await getUserByEmail(data.email);

  if (existing) {
    // User may have registered via credentials — just mark verified
    await db
      .update(users)
      .set({ isVerified: true })
      .where(eq(users.email, data.email));
    return { ...existing, isVerified: true };
  }

  const rows = await db
    .insert(users)
    .values({
      name: data.name,
      email: data.email,
      password: null,
      provider: data.provider,
      isVerified: true, // OAuth users skip email verification
      verifyCode: null,
      verifyCodeExpiry: null,
    })
    .returning();
  return rows[0];
}

export async function updateVerificationCodeUserEmail(
  user: DbUser,
  verifyCode: string,
  verifyCodeExpiry: Date,
): Promise<boolean> {
  await db
    .update(users)
    .set({ verifyCode, verifyCodeExpiry, isVerified: false })
    .where(eq(users.email, user.email));
  return true;
}

export async function verifyUserEmail(
  email: string,
  code: string,
): Promise<boolean> {
  const user = await getUserByEmail(email);
  if (
    !user ||
    user.verifyCode !== code ||
    user.verifyCodeExpiry == null ||
    user.verifyCodeExpiry < new Date()
  )
    return false;

  await db
    .update(users)
    .set({ isVerified: true, verifyCode: null })
    .where(eq(users.email, email));
  return true;
}
