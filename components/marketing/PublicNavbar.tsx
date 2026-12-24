"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Menu } from "lucide-react";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { LandingAuthActions } from "@/components/landing/LandingAuthActions";
import { cn } from "@/lib/utils";

const GUIDE_LINKS = [
  {
    href: "/guides/what-is-gpu-cloud",
    title: "What Is a GPU Cloud?",
    description: "How on-demand sessions, batch jobs, and isolation work.",
  },
  {
    href: "/guides/ffmpeg-video-encoding",
    title: "FFmpeg Video Encoding",
    description: "4K transcoding, presets, 600s cap, and CPU-mode discount.",
  },
  {
    href: "/guides/blender-3d-rendering",
    title: "Blender 3D Rendering",
    description: "Sandboxed Cycles rendering with --disable-autoexec.",
  },
] as const;

const DIRECT_LINKS = [
  { href: "/workloads", label: "Workloads" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/faq", label: "FAQ" },
] as const;

export function PublicNavbar({ home = false }: { home?: boolean }) {
  const pathname = usePathname();
  const { status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-2 z-30 mx-auto flex h-14 w-[min(1160px,calc(100%-28px))] items-center justify-between rounded-[15px] border border-white/10 bg-[#111114]/85 px-3.5 backdrop-blur-lg md:h-15 md:w-[min(1160px,calc(100%-40px))]">
      <div className="flex items-center gap-2.5">
        <div className="md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              aria-label="Open navigation menu"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-white/10 text-zinc-200 transition hover:border-white/25 hover:bg-white/5"
            >
              <Menu className="h-4 w-4" />
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-72 border-zinc-800 bg-[#0d0d10] p-5 text-zinc-50"
            >
              <SheetHeader className="border-b border-zinc-800 pb-4 text-left">
                <SheetTitle className="flex items-center gap-2.5 text-zinc-50">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-zinc-50 text-xs font-black text-zinc-950">
                    G
                  </span>
                  <span>GPUCloud</span>
                </SheetTitle>
              </SheetHeader>

              <nav
                aria-label="Mobile navigation"
                className="mt-5 flex flex-col gap-6 text-sm"
              >
                <div className="space-y-1.5">
                  <p className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                    Platform
                  </p>
                  {DIRECT_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "block rounded-lg px-2.5 py-2 transition-colors",
                        pathname === item.href
                          ? "bg-white/10 font-medium text-white"
                          : "text-zinc-300 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <p className="px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                    Guides
                  </p>
                  {GUIDE_LINKS.map((guide) => (
                    <Link
                      key={guide.href}
                      href={guide.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "block rounded-lg px-2.5 py-2 transition-colors",
                        pathname === guide.href
                          ? "bg-white/10 font-medium text-white"
                          : "text-zinc-300 hover:bg-white/5 hover:text-white",
                      )}
                    >
                      {guide.title}
                    </Link>
                  ))}
                </div>

                <div className="space-y-2 border-t border-zinc-800 pt-4">
                  {status === "authenticated" ? (
                    <Link
                      href="/instances"
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-[10px] bg-white px-3 py-2 text-center font-semibold text-zinc-950 hover:bg-zinc-200"
                    >
                      Open dashboard ↗
                    </Link>
                  ) : (
                    <>
                      <Link
                        href="/auth/login"
                        onClick={() => setMobileOpen(false)}
                        className="block rounded-[10px] border border-zinc-800 px-3 py-2 text-center font-semibold text-zinc-100 hover:border-zinc-600"
                      >
                        Sign in
                      </Link>
                      <Link
                        href="/auth/register"
                        onClick={() => setMobileOpen(false)}
                        className="block rounded-[10px] bg-white px-3 py-2 text-center font-semibold text-zinc-950 hover:bg-zinc-200"
                      >
                        Get started ↗
                      </Link>
                    </>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>

        <Link
          href={home ? "#top" : "/"}
          className="flex items-center gap-2.5 font-bold tracking-[-0.03em] text-zinc-50"
        >
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-zinc-50 text-sm font-black text-zinc-950">
            G
          </span>
          <span>GPUCloud</span>
        </Link>
      </div>

      <NavigationMenu
        aria-label="Main navigation"
        className="hidden md:flex"
      >
        <NavigationMenuList className="gap-1">
          <NavigationMenuItem>
            <NavigationMenuLink
              render={<Link href="/workloads" />}
              className={cn(
                navigationMenuTriggerStyle(),
                "bg-transparent text-zinc-300 hover:bg-white/10 hover:text-white focus:bg-white/10",
                pathname === "/workloads" && "bg-white/10 text-white",
              )}
            >
              Workloads
            </NavigationMenuLink>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuLink
              render={<Link href="/pricing" />}
              className={cn(
                navigationMenuTriggerStyle(),
                "bg-transparent text-zinc-300 hover:bg-white/10 hover:text-white focus:bg-white/10",
                pathname === "/pricing" && "bg-white/10 text-white",
              )}
            >
              Pricing
            </NavigationMenuLink>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuTrigger
              className={cn(
                "bg-transparent text-zinc-300 hover:bg-white/10 hover:text-white focus:bg-white/10 data-popup-open:bg-white/10 data-open:bg-white/10",
                pathname.startsWith("/guides") && "bg-white/10 text-white",
              )}
            >
              Guides
            </NavigationMenuTrigger>
            <NavigationMenuContent className="w-85 border border-white/10 bg-[#141418] p-2 text-zinc-100">
              <ul className="grid gap-1">
                {GUIDE_LINKS.map((guide) => (
                  <li key={guide.href}>
                    <NavigationMenuLink
                      render={<Link href={guide.href} />}
                      className={cn(
                        "block rounded-lg p-2.5 transition-colors hover:bg-white/10 focus:bg-white/10",
                        pathname === guide.href && "bg-white/10",
                      )}
                    >
                      <div className="text-sm font-medium text-zinc-50">
                        {guide.title}
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {guide.description}
                      </p>
                    </NavigationMenuLink>
                  </li>
                ))}
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuLink
              render={<Link href="/security" />}
              className={cn(
                navigationMenuTriggerStyle(),
                "bg-transparent text-zinc-300 hover:bg-white/10 hover:text-white focus:bg-white/10",
                pathname === "/security" && "bg-white/10 text-white",
              )}
            >
              Security
            </NavigationMenuLink>
          </NavigationMenuItem>

          <NavigationMenuItem>
            <NavigationMenuLink
              render={<Link href="/faq" />}
              className={cn(
                navigationMenuTriggerStyle(),
                "bg-transparent text-zinc-300 hover:bg-white/10 hover:text-white focus:bg-white/10",
                pathname === "/faq" && "bg-white/10 text-white",
              )}
            >
              FAQ
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>

      <LandingAuthActions />
    </header>
  );
}
