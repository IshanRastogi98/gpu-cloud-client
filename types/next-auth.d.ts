import "next-auth";
import "next-auth/jwt";
import { DefaultSession } from "next-auth";

// Augment NextAuth types so session.user.id and isVerified are typed everywhere

declare module "next-auth" {
  /**
   * The shape of the user object returned in the OAuth providers' `profile` callback,
   * or the object returned by your database/credentials provider.
   */
  interface User {
    id: string;
    name: string;
    email: string;
    isVerified: boolean;
    provider: string;
  }

  /**
   * Returned by `auth()`, `useSession()`, and received as a prop on the `SessionProvider`
   */
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      isVerified: boolean;
      provider: string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    name: string;
    email: string;
    isVerified: boolean;
    provider: string;
  }
}
