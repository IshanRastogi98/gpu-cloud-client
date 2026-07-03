"use client";
import { logger } from "@/lib/logger";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";

import { useState, useEffect } from "react";
import { Activity } from "lucide-react";
import { GpuStatsCard } from "./GpuStatsCard";
import { SystemInfoCard } from "./SystemInfoCard";
import type { GpuInfo, SystemInfo } from "@/types/gpu";

export function MonitorPage() {
  const [gpuInfo, setGpuInfo] = useState<GpuInfo[]>([]);
  const [sysInfo, setSysInfo] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const [gpuRes, sysRes] = await Promise.all([
        axios.get<ApiResponse<GpuInfo[] | GpuInfo>>("/api/gpu/info"),
        axios.get<ApiResponse<SystemInfo>>("/api/system"),
      ]);

      if (gpuRes.data?.success && gpuRes.data.data) {
        setGpuInfo(Array.isArray(gpuRes.data.data) ? gpuRes.data.data : [gpuRes.data.data]);
      }
      if (sysRes.data?.success && sysRes.data.data) {
        setSysInfo(sysRes.data.data);
      }
    } catch (err) {
      logger.error({ err: err }, '[MonitorPage]');
      // Monitor page polls frequently, so we might just want to silently fail or log to console
      // to avoid spamming toasts every 10 seconds if offline.
      if (axios.isAxiosError(err)) {
        console.error(err.response?.data?.message || "Failed to fetch telemetry");
      } else {
        console.error("Failed to fetch telemetry");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const int = setInterval(fetchStats, 10000); // Poll every 10s
    return () => clearInterval(int);
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
          <Activity className="w-8 h-8 text-violet-400" />
          Hardware Monitor
        </h1>
        <p className="text-white/50 mt-2 text-lg">
          Live telemetry from the host system.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <SystemInfoCard info={sysInfo} loading={loading} />
        </div>
        <div className="lg:col-span-2 space-y-6">
          {loading && gpuInfo.length === 0 ? (
            <div className="h-64 rounded-xl bg-white/5 animate-pulse" />
          ) : gpuInfo.length === 0 ? (
            <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
              No GPU telemetry available.
            </div>
          ) : (
            gpuInfo.map((gpu, idx) => <GpuStatsCard key={idx} gpu={gpu} />)
          )}
        </div>
      </div>
    </div>
  );
}
