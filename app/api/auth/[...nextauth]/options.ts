import { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { LoginSchema } from "@/lib/schemas/user.schema";
import { getUserByEmail, createOAuthUser } from "@/lib/user";
import { verifyPassword } from "@/lib/crypto";
import { logger, formatApiError } from "@/lib/logger";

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
      async authorize(credentials: any): Promise<any> {
        let res = null;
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

          // Block sign-in for unverified credentials users
          if (!user.isVerified) throw new Error("EMAIL_NOT_VERIFIED");

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            isVerified: true,
            provider: user.provider,
          };
        } catch (error) {
          logger.error(
            {
              error,
            },
            "[auth.signIn.authorize]",
          );
        }
        return res;
      },
    }),
  ],

  callbacks: {
    async signIn({ user, account }) {
      // OAuth users are auto-verified — upsert into our users table
      try {
        if (account?.provider !== "credentials" && user.email && user.name) {
          await createOAuthUser({
            name: user.name,
            email: user.email,
            provider: account!.provider,
          });
        }
      } catch (error) {
        logger.error(
          {
            path:
              typeof req !== "undefined"
                ? req.url
                : typeof request !== "undefined"
                  ? request.url
                  : undefined,
            method:
              typeof req !== "undefined"
                ? req.method
                : typeof request !== "undefined"
                  ? request.method
                  : undefined,
            error_kind: error instanceof Error ? error.name : undefined,
            error_message:
              error instanceof Error ? error.message : String(error),
            error_stack: error instanceof Error ? error.stack : undefined,
          },
          "[auth.signIn.createOAuthUser]",
        );
        return false;
      }

      return true;
    },

    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.isVerified = user.isVerified;
        token.name = user.name;
        token.email = user.email;
        token.provider = user.provider;
      }
      return token;
    },

    async session({ session, token }) {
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
