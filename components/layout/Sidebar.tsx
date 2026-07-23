"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Server, List, CreditCard, HardDrive, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { name: "Instances", href: "/instances", icon: Server },
  { name: "Jobs", href: "/jobs", icon: List },
  { name: "Billing", href: "/billing", icon: CreditCard },
  { name: "Storage", href: "/storage", icon: HardDrive },
  // { name: 'Monitor',   href: '/monitor',   icon: Activity },
];

export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-white/5 border-r border-white/10 p-4",
        className,
      )}
    >
      <div className="flex items-center gap-2 px-2 mb-8">
        <span className="text-violet-400 text-2xl">⬡</span>
        <span className="font-bold text-lg text-white tracking-tight">
          GPUCloud
        </span>
      </div>

      <nav className="space-y-1 flex-1">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
                isActive
                  ? "bg-violet-600/20 text-violet-300"
                  : "text-white/50 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon
                className={cn(
                  "w-5 h-5",
                  isActive ? "text-violet-400" : "text-white/40",
                )}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
