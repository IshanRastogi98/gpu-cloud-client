"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { signOut, useSession } from "next-auth/react";
import { Menu, LogOut } from "lucide-react";
import { logger } from "@/lib/logger";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Sidebar } from "./Sidebar";

export function Topbar() {
  const { data: session } = useSession();
  const [gpuStatus, setGpuStatus] = useState<"online" | "offline" | "checking">(
    "checking",
  );

  useEffect(() => {
    let mounted = true;

    async function checkGpu() {
      try {
        const res = await axios.get("/api/gpu/info");
        if (mounted) setGpuStatus(res.status === 200 ? "online" : "offline");
      } catch (err) {
        logger.error({ err }, "[Topbar.checkGpu]");
        if (mounted) setGpuStatus("offline");
      }
    }

    checkGpu();
    const int = setInterval(checkGpu, 30000); // Poll every 30s
    return () => {
      mounted = false;
      clearInterval(int);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between px-6 h-16 bg-[#0a0a0f]/80 backdrop-blur-md border-b border-white/10">
      {/* Mobile Sidebar Trigger */}
      <div className="md:hidden flex items-center">
        <Sheet>
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="text-white/70 hover:text-white"
              />
            }
          >
            <Menu className="w-5 h-5" />
          </SheetTrigger>
          <SheetContent
            side="left"
            className="p-0 bg-[#0a0a0f] border-r border-white/10 w-64"
          >
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <Sidebar />
          </SheetContent>
        </Sheet>
      </div>

      <div className="hidden md:flex items-center gap-2">
        <div className="text-sm text-white/50 font-medium">Dashboard</div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-6 ml-auto">
        {/* GPU Status Indicator */}
        <div className="flex items-center gap-2">
          <div className="relative flex h-3 w-3">
            {gpuStatus === "online" && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            )}
            <span
              className={`relative inline-flex rounded-full h-3 w-3 ${
                gpuStatus === "online"
                  ? "bg-green-500"
                  : gpuStatus === "checking"
                    ? "bg-yellow-500"
                    : "bg-red-500"
              }`}
            ></span>
          </div>
          <span className="text-xs text-white/50 font-medium hidden sm:inline-block">
            {gpuStatus === "online"
              ? "GPU Online"
              : gpuStatus === "checking"
                ? "Checking..."
                : "GPU Offline"}
          </span>
        </div>

        {/* User Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger>
            <div className="relative h-8 w-8 rounded-full">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-violet-600 text-white text-xs">
                  {session?.user?.name?.substring(0, 2).toUpperCase() ?? "U"}
                </AvatarFallback>
              </Avatar>
            </div>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            className="w-56 border-white/10 bg-[#12121a] text-white"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{session?.user?.name}</p>
                  <p className="text-xs text-white/50">
                    {session?.user?.email}
                  </p>
                </div>
              </DropdownMenuLabel>

              <DropdownMenuSeparator className="bg-white/10" />

              <DropdownMenuItem
                onClick={() => signOut()}
                className="cursor-pointer text-red-400 focus:bg-white/5 focus:text-red-300"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
