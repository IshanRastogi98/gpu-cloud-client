"use client";
import { logger } from "@/lib/logger";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { Server } from "lucide-react";
import { GpuCatalog } from "./GpuCatalog";
import { ContainerList } from "./ContainerList";
import type { GpuSpec } from "@/types/gpu";
import type { Container } from "@/types/container";

export function InstancesPage() {
  const [gpus, setGpus] = useState<GpuSpec[]>([]);
  const [containers, setContainers] = useState<Container[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [gpuRes, contRes] = await Promise.all([
        axios.get<ApiResponse<GpuSpec[]>>("/api/gpu/available"),
        axios.get<ApiResponse<Container[]>>("/api/containers"),
      ]);

      if (gpuRes.data?.success) {
        setGpus(gpuRes.data.data ?? []);
      }

      if (contRes.data?.success) {
        setContainers(contRes.data.data ?? []);
      }
    } catch (err) {
      logger.error({ err: err }, "[InstancesPage]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to fetch instances");
      } else {
        toast.error("Failed to fetch instances");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const int = setInterval(fetchData, 5000);
    return () => clearInterval(int);
  }, []);

  return (
    <div className="space-y-12">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-3">
          <Server className="w-8 h-8 text-violet-400" />
          Instances
        </h1>
        <p className="text-white/50 mt-2 text-lg">
          Launch and manage your GPU containers.
        </p>
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-semibold text-white">Your Containers</h2>
        <ContainerList
          containers={containers}
          loading={loading}
          onRefresh={fetchData}
        />
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-semibold text-white">Available GPUs</h2>
        <GpuCatalog gpus={gpus} loading={loading} onLaunch={fetchData} />
      </div>
    </div>
  );
}
