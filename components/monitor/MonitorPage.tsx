"use client";
import { logger } from "@/lib/logger";
import { useState, useEffect } from "react";
import { Activity } from "lucide-react";
import { GpuStatsCard } from "./GpuStatsCard";
import { SystemInfoCard } from "./SystemInfoCard";
import type { LiveHostNode } from "@/types/host_nodes";
import {
  getHostsList,
  refreshHostStatus,
} from "@/app/(dashboard)/monitor/actions";

export function MonitorPage() {
  const [hosts, setHosts] = useState<LiveHostNode[]>([]);
  const [refreshing, setRefreshing] = useState(true);

  const fetchLive = async () => {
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
            } else {
              return { ...host, ok: false } as LiveHostNode;
            }
          }),
        );
        setHosts(liveHosts);
      } else {
        logger.error(response.message || "Failed to fetch hosts");
      }
    } catch (error) {
      logger.error({ error }, "Error fetching hosts");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLive();
    const int = setInterval(fetchLive, 60000); // Poll every 60s
    return () => clearInterval(int);
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
            <Activity className="w-8 h-8 text-violet-400" />
            Hardware Monitor
          </h1>
          <p className="text-white/50 mt-2 text-lg">
            Live telemetry from the host fleet.
          </p>
        </div>
        <button
          onClick={fetchLive}
          disabled={refreshing}
          className="rounded-lg bg-white/5 border border-white/10 px-4 py-2 text-white hover:bg-white/10 transition-colors disabled:opacity-50 text-sm font-medium"
        >
          {refreshing ? "Refreshing..." : "Refresh Status"}
        </button>
      </div>

      {refreshing && hosts.length === 0 ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-64 rounded-xl bg-white/5" />
          <div className="h-64 rounded-xl bg-white/5" />
        </div>
      ) : hosts.length === 0 ? (
        <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
          No hosts found or telemetry unavailable.
        </div>
      ) : (
        <div className="space-y-12">
          {hosts.map((host) => {
            const isActive = host.status === "online" && host.ok;
            return (
              <div key={host.tunnelUrl} className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      {isActive && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                          isActive ? "bg-emerald-400" : "bg-red-500"
                        }`}
                      />
                    </span>
                    <h2 className="text-xl font-bold text-white tracking-tight">
                      {host.tunnelUrl}
                    </h2>
                  </div>
                  {!isActive && (
                    <span className="text-sm text-red-400 font-medium bg-red-400/10 px-2 py-0.5 rounded">
                      Offline
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                  <div className="lg:col-span-1">
                    <SystemInfoCard info={host.system} loading={refreshing} />
                  </div>
                  <div className="lg:col-span-2 space-y-6">
                    {!host.gpuInfo ? (
                      <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40 h-full flex items-center justify-center">
                        No GPU telemetry available.
                      </div>
                    ) : (
                      <GpuStatsCard gpu={host.gpuInfo} />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
