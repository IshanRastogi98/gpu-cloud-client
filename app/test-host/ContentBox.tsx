"use client";
import { logger } from "@/lib/logger";
import { HostNode } from "@/types/host_nodes";

import { useEffect, useState } from "react";
import { getHostsList, refreshHostStatus } from "./actions";
import axios from "axios";

interface HostFields {
  tunnelUrl: string;
  gpuName: string | null;
  vramMb: number | null;
  cores: number | null;
  status: string | null;
  lastSeen: Date | null;
  ok: boolean;

  system?: {
    platform: string;
    arch: string;
    uptime: number;
    total_ram: number;
    free_ram: number;
    cpus: number;
  } | null;

  gpuInfo?: {
    gpu_name: string;
    vram_total_mb: number;
    vram_used_mb: number;
    cores: number;
    driver_version: string;
  } | null;

  gpuAvailable?: boolean | null;

  containers?:
    | {
        id: string;
        image: string;
        state: string;
        ports: string;
        mounts: string;
      }[]
    | null;
}

const ContentBox = () => {
  const [hosts, setHosts] = useState<HostFields[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async (host: HostFields) => {
    try {
      setRefreshing(true);

      const response = await refreshHostStatus(host.tunnelUrl);
      logger.info({ response }, "Host refreshed successfully");
      if (response.success && response.data) {
        setHosts((prev) =>
          prev.map((h) =>
            h.tunnelUrl === host.tunnelUrl
              ? {
                  ...h,
                  ok: response.data.ok,
                  system: response.data.system,
                  gpuInfo: response.data.gpuInfo,
                  gpuAvailable: response.data.gpuAvailable,
                  containers: response.data.containers,
                }
              : h,
          ),
        );
      } else {
        logger.error(response.message || "Failed to refresh host");
      }
    } catch (error) {
      logger.error({ error }, "Error checking host status");
      setHosts((prev) =>
        prev.map((h) =>
          h.tunnelUrl === host.tunnelUrl ? { ...h, ok: false } : h,
        ),
      );
    } finally {
      setRefreshing(false);
    }
  };

  async function fetchLive() {
    try {
      setRefreshing(true);
      const response = await getHostsList();
      if (response.success && response.data) {
        const hosts = await Promise.all(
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
              };
            } else {
              return { ...host, ok: false };
            }
          }),
        );
        setHosts(hosts);
      } else {
        logger.error(response.message || "Failed to fetch hosts");
      }
    } catch (error) {
      logger.error({ error }, "Error fetching hosts");
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchLive();
    const int = setInterval(fetchLive, 60000);

    return () => {
      clearInterval(int);
    };
  }, []);

  return (
    <>
      <div className="col-span-full mb-4 flex justify-between">
        <button
          onClick={fetchLive}
          disabled={refreshing}
          className="rounded-md bg-primary px-4 py-2 text-black disabled:opacity-50"
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {hosts &&
          hosts.map((host) => {
            const isActive = host.status === "online" && host.ok === true;
            return (
              <div
                key={host.tunnelUrl}
                className="group relative overflow-hidden rounded-lg border border-white/10 bg-[#12181F] p-5 transition-colors hover:border-white/20"
              >
                {/* Status bar */}
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2 w-2">
                      {isActive && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                          isActive ? "bg-emerald-400" : "bg-red-500/70"
                        }`}
                      />
                    </span>
                    <span
                      className={`font-mono text-[11px] uppercase tracking-wider ${
                        isActive ? "text-emerald-400" : "text-red-400/80"
                      }`}
                    >
                      {isActive ? `${host.status} | OK` : "OFFLINE"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-white/30">
                    {host!.lastSeen!.toString()}
                  </span>
                </div>

                {/* Tunnel URL — primary identifier */}
                <p className="mb-4 truncate font-mono text-sm text-white/90">
                  {host.tunnelUrl}
                </p>

                {/* Data grid */}
                <div className="grid gap-3 border-t border-white/5 pt-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                        GPU
                      </p>
                      <p className="mt-1 truncate font-mono text-xs text-white/70">
                        {host.gpuInfo?.gpu_name || host.gpuName}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                        VRAM
                      </p>
                      <p className="mt-1 font-mono text-xs text-white/70">
                        {host.gpuInfo
                          ? `${host.gpuInfo.vram_used_mb.toLocaleString()} / ${host.gpuInfo.vram_total_mb.toLocaleString()}`
                          : host.vramMb?.toLocaleString()}{" "}
                        MB
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                        Cores
                      </p>
                      <p className="mt-1 font-mono text-xs text-white/70">
                        {host.gpuInfo?.cores || host.cores}
                      </p>
                    </div>
                  </div>

                  {/* Live System Stats */}
                  {host.system && (
                    <div className="grid grid-cols-3 gap-3 border-t border-white/5 pt-3">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                          System RAM
                        </p>
                        <p className="mt-1 font-mono text-xs text-white/70">
                          {Math.round(
                            (host.system.total_ram - host.system.free_ram) /
                              1024 /
                              1024 /
                              1024,
                          )}{" "}
                          /{" "}
                          {Math.round(
                            host.system.total_ram / 1024 / 1024 / 1024,
                          )}{" "}
                          GB
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                          Uptime
                        </p>
                        <p className="mt-1 font-mono text-xs text-white/70">
                          {Math.round(host.system.uptime / 3600)}h
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                          OS
                        </p>
                        <p className="mt-1 font-mono text-xs text-white/70">
                          {host.system.platform} {host.system.arch}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="mt-2 flex justify-end">
                    <button
                      onClick={() => handleRefresh(host)}
                      disabled={refreshing}
                      className="inline-flex items-center justify-center rounded-md border border-white/10 px-4 py-1 text-xs font-mono text-white hover:bg-white/5 transition-colors disabled:opacity-50"
                    >
                      {refreshing ? "Refreshing..." : "Refresh Live Stats"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
      </div>
    </>
  );
};
export default ContentBox;
