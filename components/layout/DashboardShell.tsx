"use client";

import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-50">
      <div className="hidden md:block w-[238px] shrink-0">
        <div className="fixed inset-y-0 left-0 w-[238px]">
          <Sidebar />
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />

        <main className="flex-1 px-4 py-6 md:px-7 md:py-7">
          <div className="mx-auto max-w-[1220px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
