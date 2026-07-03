import NextAuth from "next-auth";
import { authOptions } from "./options";

export const { signIn, signOut, auth, handlers } = NextAuth(authOptions);

// get and post are fixed verbs used in this NextAuth Frameworks

export const { GET, POST } = handlers;
