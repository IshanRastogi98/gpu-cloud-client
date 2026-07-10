"use client";
import { logger } from "@/lib/logger";
import axios, { AxiosError, AxiosResponse } from "axios";
import type { ApiResponse } from "@/types/api";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { Server } from "lucide-react";
import { GpuCatalog } from "./GpuCatalog";
import { ContainerList } from "./ContainerList";
import type { GpuSpec } from "@/types/gpu";
import type { Container } from "@/types/container";

const getErrorMessage = (
  res: PromiseSettledResult<AxiosResponse<ApiResponse<any>>>,
): string | null => {
  if (res.status === "rejected") {
    const axiosError = res.reason;
    // Pull error message from server JSON payload if available, else use network message
    return (
      axiosError?.response?.data?.message ||
      axiosError?.message ||
      "Network Error"
    );
  }

  // Fallback if backend sends status 200 but success payload is false
  if (res.status === "fulfilled" && !res.value.data?.success) {
    return res.value.data.message || "Operation failed";
  }

  return null;
};

export function InstancesPage() {
  const [gpus, setGpus] = useState<GpuSpec[]>([]);
  const [containers, setContainers] = useState<Container[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [gpuRes, contRes] = await Promise.allSettled([
        axios.get<ApiResponse<GpuSpec[]>>("/api/gpu/available"),
        axios.get<ApiResponse<Container[]>>("/api/containers"),
      ]);

      const gpuError = getErrorMessage(gpuRes);
      const contError = getErrorMessage(contRes);

      logger.info(
        {
          gpuFetched: !gpuError,
          containersFetched: !contError,
          errors: { gpuError, contError },
        },
        "[InstancesPage] Fetched data summary",
      );

      if (!contError && contRes.status === "fulfilled") {
        setContainers(contRes.value.data.data ?? []);
      }

      if (!gpuError && gpuRes.status === "fulfilled") {
        // Extracts your API wrapper structure: axiosResponse.data.data
        setGpus(gpuRes.value.data.data ?? []);
      }

      if (gpuError && contError) {
        setGpus([]);
        throw new Error(`GPU: ${gpuError} | Containers: ${contError}`);
      } else if (gpuError) {
        setGpus([]);
        throw new Error(`GPU Error: ${gpuError}`);
      } else if (contError) {
        throw new Error(`Container Error: ${contError}`);
      }
    } catch (err: any) {
      logger.error(
        { message: err.message },
        "[InstancesPage] Critical failure in data initialization",
      );
      toast.error(err.message || "Failed to fetch instances");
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
