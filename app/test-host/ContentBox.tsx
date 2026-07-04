"use client";
import { logger } from "@/lib/logger";
import { HostNode } from "@/types/host_nodes";

import { useEffect, useState } from "react";
import { getHostsList } from "./actions";
import axios from "axios";

interface HostFields {
  tunnelUrl: string;
  gpuName: string | null;
  vramMb: number | null;
  cores: number | null;
  status: string | null;
  lastSeen: Date | null;
  ok: boolean;
}
interface HealthResponse {
  ok: boolean;
}

const ContentBox = () => {
  const [hosts, setHosts] = useState<HostFields[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const handleCheckStatus = async (host: HostFields): Promise<void> => {
    try {
      setRefreshing(true);
      const res = await axios.get<HealthResponse>(`${host.tunnelUrl}/health`);
      if (res.status === 200) {
        setHosts((prev) =>
          prev.map((h) =>
            h.tunnelUrl === host.tunnelUrl ? { ...h, ok: res.data.ok } : h,
          ),
        );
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

  useEffect(() => {
    const int = setInterval(async () => {
      try {
        const response = await getHostsList();
        if (response.success && response.data) {
          const hosts = await Promise.all(
            response.data.map(async (host) => {
              const res = await axios.get<HealthResponse>(
                `${host.tunnelUrl}/health`,
              );
              if (res.status === 200) {
                return { ...host, ok: res.data.ok };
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
      }
    }, 6000);

    return () => {
      clearInterval(int);
    };
  });
  return (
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
              <div className="grid grid-cols-3 gap-3 border-t border-white/5 pt-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                    GPU
                  </p>
                  <p className="mt-1 truncate font-mono text-xs text-white/70">
                    {host.gpuName}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                    VRAM
                  </p>
                  <p className="mt-1 font-mono text-xs text-white/70">
                    {host!.vramMb!.toLocaleString()} MB
                  </p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/30">
                    Cores
                  </p>
                  <p className="mt-1 font-mono text-xs text-white/70">
                    {host.cores}
                  </p>
                  <button
                    onClick={() => handleCheckStatus(host)}
                    disabled={refreshing}
                    className="mt-2 inline-flex items-center justify-center rounded-md border border-white/10 px-4 py-1 text-xs font-mono text-white hover:bg-white/5"
                  >
                    {refreshing ? "Checking..." : "Check Status"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
    </div>
  );
};
export default ContentBox;
