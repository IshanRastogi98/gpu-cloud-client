import { type NextAuthConfig, CredentialsSignin } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { LoginSchema } from "@/lib/schemas/user.schema";
import { getUserByEmail, createOAuthUser, normalizeEmail } from "@/lib/user";
import { verifyPassword } from "@/lib/crypto";
import { logger, formatApiError } from "@/lib/logger";

export class EmailNotVerifiedError extends CredentialsSignin {
  code = "EMAIL_NOT_VERIFIED";
}

async function isOAuthEmailVerified(
  provider: string,
  profile: Record<string, unknown> | undefined,
  accessToken: string | undefined,
  email: string,
): Promise<boolean> {
  if (provider === "google") {
    return profile?.email_verified === true;
  }

  if (provider === "github") {
    if (profile?.email_verified === true || profile?.verified === true) {
      return true;
    }
    if (!accessToken) return false;
    try {
      const res = await fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return false;
      const emails = (await res.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const normalized = normalizeEmail(email);
      return emails.some(
        (e) =>
          normalizeEmail(e.email) === normalized && e.verified === true,
      );
    } catch {
      return false;
    }
  }

  return false;
}

export const authOptions: NextAuthConfig = {
  session: { strategy: "jwt" },

  providers: [
    Google,
    GitHub,

    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        try {
          const parsed = LoginSchema.safeParse(credentials);
          if (!parsed.success) return null;

          const user = await getUserByEmail(parsed.data.email);
          if (!user || !user.password) return null;

          const valid = await verifyPassword(
            parsed.data.password,
            user.password,
          );
          if (!valid) return null;

          if (!user.isVerified) {
            throw new EmailNotVerifiedError();
          }

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            isVerified: true,
            provider: user.provider ?? "credentials",
            sessionVersion: user.sessionVersion,
          };
        } catch (error) {
          if (error instanceof CredentialsSignin) {
            throw error;
          }
          logger.error(
            { error },
            "[auth.signIn.authorize]",
          );
          return null;
        }
      },
    }),
  ],

  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        if (account?.provider && account.provider !== "credentials") {
          if (!user.email || !user.name) return false;

          const emailVerified = await isOAuthEmailVerified(
            account.provider,
            profile as Record<string, unknown> | undefined,
            account.access_token,
            user.email,
          );

          const dbUser = await createOAuthUser({
            name: user.name,
            email: user.email,
            provider: account.provider,
            emailVerified,
          });

          // Bind canonical DB UUID & sessionVersion onto NextAuth user for JWT callback
          user.id = dbUser.id;
          user.email = dbUser.email;
          user.isVerified = Boolean(dbUser.isVerified);
          user.provider = dbUser.provider ?? account.provider;
          user.sessionVersion = dbUser.sessionVersion;
        }
      } catch (error) {
        logger.error(
          formatApiError(undefined, error),
          "[auth.signIn.createOAuthUser]",
        );
        return false;
      }

      return true;
    },

    async jwt({ token, user }) {
      if (user) {
        token.id = user.id ?? token.id;
        token.isVerified = user.isVerified;
        token.name = user.name ?? token.name;
        token.email = user.email ?? token.email;
        token.provider = user.provider ?? token.provider;
        token.sessionVersion = user.sessionVersion ?? 1;
        token.revoked = false;
        return token;
      }

      if (token.email) {
        const dbUser = await getUserByEmail(token.email);
        if (
          !dbUser ||
          (token.sessionVersion !== undefined &&
            dbUser.sessionVersion !== token.sessionVersion)
        ) {
          token.revoked = true;
          return token;
        }
        token.id = dbUser.id;
        token.isVerified = Boolean(dbUser.isVerified);
      }

      return token;
    },

    async session({ session, token }) {
      if (token.revoked) {
        return { ...session, user: undefined } as unknown as typeof session;
      }
      session.user.id = token.id;
      session.user.name = token.name;
      session.user.email = token.email;
      session.user.isVerified = token.isVerified;
      session.user.provider = token.provider;
      return session;
    },
  },

  pages: {
    signIn: "/auth/login",
    error: "/auth/error",
  },
};
