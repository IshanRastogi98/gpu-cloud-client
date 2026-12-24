"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import axios from "axios";
import { Menu, LogOut, Wallet } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Sidebar, WORKSPACE_NAV, ACCOUNT_NAV, RESOURCES_NAV } from "./Sidebar";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import type { ApiResponse } from "@/types/api";

const ALL_NAV = [...WORKSPACE_NAV, ...ACCOUNT_NAV, ...RESOURCES_NAV];

export function Topbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [balancePaise, setBalancePaise] = useState<number | null>(null);

  const currentSection =
    ALL_NAV.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )?.name ?? "Workspace";

  const fetchBalance = useCallback(async () => {
    if (!session?.user?.email) return;
    try {
      const res = await axios.get<ApiResponse<{ creditsBalancePaise: number }>>(
        "/api/user/balance",
      );
      if (res.data?.success && res.data.data) {
        setBalancePaise(res.data.data.creditsBalancePaise);
      }
    } catch {
      // Keep last known balance on transient network failure
    }
  }, [session?.user?.email]);

  useVisibleInterval(fetchBalance, 30_000, Boolean(session?.user?.email));

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut({ redirect: false });
    } finally {
      // Full navigation clears Next.js router and SessionProvider caches cleanly
      window.location.href = "/auth/login";
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-13.5 shrink-0 items-center justify-between border-b border-zinc-800 bg-[#09090b]/85 px-4 backdrop-blur-md md:px-7">
      <div className="flex items-center gap-3">
        <div className="md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                  className="h-8 w-8 rounded-lg border border-zinc-800 bg-zinc-900/70 text-zinc-200 hover:bg-zinc-800"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              }
            />
            <SheetContent
              side="left"
              className="w-62 border-zinc-800 bg-[#0d0d10] p-0 text-zinc-50"
            >
              <Sidebar onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </div>

        <div className="flex items-center gap-2 text-[13px] text-zinc-400">
          <span className="hidden sm:inline text-zinc-500">GPUCloud</span>
          <span className="hidden sm:inline text-zinc-700">/</span>
          <span className="font-medium text-zinc-100">{currentSection}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          href="/billing"
          className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1 text-xs text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
        >
          <Wallet className="h-3.5 w-3.5 text-[#65e6a4]" />
          <span className="hidden sm:inline text-zinc-500">Balance</span>
          <strong className="font-semibold tabular-nums text-zinc-100">
            {balancePaise !== null
              ? `₹${(balancePaise / 100).toFixed(2)}`
              : "—"}
          </strong>
        </Link>

        <Button
          variant="ghost"
          size="sm"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="h-8 gap-1.5 rounded-lg border border-zinc-800 bg-transparent px-2.5 text-xs text-zinc-400 hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100 disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {signingOut ? "Signing out…" : "Sign out"}
          </span>
        </Button>
      </div>
    </header>
  );
}
