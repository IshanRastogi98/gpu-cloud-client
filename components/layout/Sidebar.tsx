"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Server,
  ListChecks,
  Activity,
  HardDrive,
  CreditCard,
  BookOpen,
} from "lucide-react";

export const WORKSPACE_NAV =
  process.env.NODE_ENV !== "development"
    ? ([
        { name: "Instances", href: "/instances", icon: Server },
        { name: "Jobs", href: "/jobs", icon: ListChecks },
        { name: "Storage", href: "/storage", icon: HardDrive },
      ] as const)
    : ([
        { name: "Instances", href: "/instances", icon: Server },
        { name: "Jobs", href: "/jobs", icon: ListChecks },
        { name: "Monitor", href: "/monitor", icon: Activity },
        { name: "Storage", href: "/storage", icon: HardDrive },
      ] as const);

export const ACCOUNT_NAV = [
  { name: "Billing", href: "/billing", icon: CreditCard },
] as const;

export const RESOURCES_NAV = [
  { name: "Guides", href: "/workspace-guides", icon: BookOpen },
] as const;

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  const userName = session?.user?.name || "Workspace User";
  const userEmail = session?.user?.email || "";
  const initials = userName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderGroup = (
    title: string,
    items: ReadonlyArray<{
      name: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
    }>,
  ) => (
    <div className="space-y-1">
      <div className="px-2.5 pb-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
        {title}
      </div>
      {items.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`relative flex items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-[13px] transition-colors ${
              isActive
                ? "bg-[#19191d] font-medium text-zinc-50 shadow-[inset_2px_0_0_#65e6a4]"
                : "text-zinc-400 hover:bg-[#16161a] hover:text-zinc-100"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{item.name}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <aside className="flex h-full w-full flex-col justify-between border-r border-zinc-800 bg-[#0d0d10] px-3 py-4">
      <div className="space-y-6">
        <Link
          href="/instances"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-2.5 py-1 text-zinc-50"
        >
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-zinc-50 text-xs font-black text-zinc-950">
            G
          </span>
          <span className="text-[15px] font-bold tracking-tight">GPUCloud</span>
        </Link>

        <nav aria-label="Workspace navigation" className="space-y-5">
          {renderGroup("Workspace", WORKSPACE_NAV)}
          {renderGroup("Account", ACCOUNT_NAV)}
          {renderGroup("Resources", RESOURCES_NAV)}
        </nav>
      </div>

      <div className="mt-4 flex items-center gap-2.5 border-t border-zinc-800 pt-3.5 px-1.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-zinc-700 bg-zinc-800 text-[11px] font-semibold text-zinc-100">
          {initials || "GC"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-zinc-100">
            {userName}
          </p>
          {userEmail && (
            <p className="truncate text-[11px] text-zinc-500">{userEmail}</p>
          )}
        </div>
      </div>
    </aside>
  );
}
