"use client";

import { useState, useCallback } from "react";
import { RefreshCw } from "lucide-react";
import { logger } from "@/lib/logger";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import type { LiveHostNode } from "@/types/host_nodes";
import {
  getHostsList,
  refreshHostStatus,
} from "@/app/(dashboard)/monitor/actions";
import { Button } from "@/components/ui/button";
import { GpuStatsCard } from "./GpuStatsCard";
import { SystemInfoCard } from "./SystemInfoCard";

export function MonitorPage() {
  const [hosts, setHosts] = useState<LiveHostNode[]>([]);
  const [refreshing, setRefreshing] = useState(true);

  const fetchLive = useCallback(async () => {
    try {
      setRefreshing(true);
      const response = await getHostsList();
      if (response.success && response.data) {
        const liveHosts = await Promise.all(
          response.data.map(async (host) => {
            const res = await refreshHostStatus(host.tunnelUrl);
            if (res.success && res.data) {
              return {
                ...host,
                ok: res.data.ok,
                system: res.data.system,
                gpuInfo: res.data.gpuInfo,
                gpuAvailable: res.data.gpuAvailable,
                containers: res.data.containers,
              } as LiveHostNode;
            }
            return { ...host, ok: false } as LiveHostNode;
          }),
        );
        setHosts(liveHosts);
      } else {
        logger.error(response.message || "Failed to fetch hosts");
      }
    } catch (error: unknown) {
      logger.error({ error }, "Error fetching hosts");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useVisibleInterval(fetchLive, 60_000);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.03em] text-zinc-50">
            Monitor
          </h1>
          <p className="mt-1 text-[13px] text-zinc-400">
            Live host connection, GPU telemetry, and system health.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchLive}
          disabled={refreshing}
          className="h-9 gap-2 rounded-[10px] border-zinc-800 bg-zinc-900 px-3.5 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          {refreshing ? "Refreshing…" : "Refresh Status"}
        </Button>
      </div>

      {refreshing && hosts.length === 0 ? (
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-[14px] bg-zinc-900" />
          <div className="h-64 animate-pulse rounded-[16px] bg-zinc-900" />
        </div>
      ) : hosts.length === 0 ? (
        <div className="gpu-panel rounded-[16px] p-10 text-center text-sm text-zinc-500">
          No hosts found or telemetry unavailable.
        </div>
      ) : (
        <div className="space-y-8">
          {hosts.map((host) => {
            const isActive = host.status === "online" && host.ok;
            const vramPct =
              host.gpuInfo && host.gpuInfo.vram_total_mb > 0
                ? Math.round(
                    (host.gpuInfo.vram_used_mb / host.gpuInfo.vram_total_mb) *
                      100,
                  )
                : 0;
            const containerCount = Array.isArray(host.containers)
              ? host.containers.length
              : 0;

            return (
              <div key={host.tunnelUrl} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        isActive ? "bg-[#65e6a4]" : "bg-red-500"
                      }`}
                    />
                    <h2 className="font-mono text-sm font-semibold text-zinc-100">
                      {host.tunnelUrl}
                    </h2>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      isActive
                        ? "border-[#65e6a4]/30 bg-[#65e6a4]/10 text-[#65e6a4]"
                        : "border-red-500/30 bg-red-500/10 text-red-300"
                    }`}
                  >
                    {isActive ? "Online" : "Offline"}
                  </span>
                </div>

                {/* 3 KPI cards per host */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="gpu-panel rounded-[14px] p-4">
                    <div className="text-xs text-zinc-400">Host connection</div>
                    <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] text-zinc-50">
                      {isActive ? "Connected" : "Unreachable"}
                    </div>
                    <div
                      className={`mt-1.5 text-xs ${
                        isActive ? "text-[#65e6a4]" : "text-red-400"
                      }`}
                    >
                      {isActive ? "Heartbeat healthy" : "Check host daemon"}
                    </div>
                  </div>

                  <div className="gpu-panel rounded-[14px] p-4">
                    <div className="text-xs text-zinc-400">VRAM utilization</div>
                    <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
                      {host.gpuInfo ? `${vramPct}%` : "—"}
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#65e6a4] to-[#a5a5ff]"
                        style={{ width: `${Math.max(4, vramPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="gpu-panel rounded-[14px] p-4">
                    <div className="text-xs text-zinc-400">
                      Running workloads
                    </div>
                    <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
                      {containerCount}
                    </div>
                    <div className="mt-1.5 text-xs text-zinc-500">
                      {host.gpuAvailable ? "GPU ready" : "GPU busy or offline"}
                    </div>
                  </div>
                </div>

                {/* 2-col telemetry + system health */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {host.gpuInfo ? (
                    <GpuStatsCard gpu={host.gpuInfo} />
                  ) : (
                    <div className="gpu-panel flex items-center justify-center rounded-[16px] p-8 text-sm text-zinc-500">
                      No GPU telemetry available.
                    </div>
                  )}

                  <SystemInfoCard info={host.system} loading={refreshing} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
