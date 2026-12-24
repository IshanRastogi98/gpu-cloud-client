"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <SessionProvider refetchOnWindowFocus={false} refetchInterval={0}>
        {children}
        <Toaster theme="dark" position="bottom-right" />
      </SessionProvider>
    </ThemeProvider>
  );
}
