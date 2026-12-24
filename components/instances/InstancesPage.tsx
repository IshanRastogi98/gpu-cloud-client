"use client";

import { useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import axios from "axios";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
import { getErrorMessage } from "@/lib/getErrorMessage";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import type { ApiResponse } from "@/types/api";
import type { GpuSpec } from "@/types/gpu";
import type { Container } from "@/types/container";
import { GpuCatalog } from "./GpuCatalog";
import { ContainerList } from "./ContainerList";

export function InstancesPage() {
  const { status } = useSession();
  const [gpus, setGpus] = useState<GpuSpec[]>([]);
  const [containers, setContainers] = useState<Container[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [gpuRes, contRes] = await Promise.allSettled([
        axios.get<ApiResponse<GpuSpec[]>>("/api/gpu/available"),
        axios.get<ApiResponse<Container[]>>("/api/containers"),
      ]);

      const isUnauthorized =
        (gpuRes.status === "rejected" &&
          axios.isAxiosError(gpuRes.reason) &&
          gpuRes.reason.response?.status === 401) ||
        (contRes.status === "rejected" &&
          axios.isAxiosError(contRes.reason) &&
          contRes.reason.response?.status === 401);
      if (isUnauthorized) {
        return;
      }

      const gpuError = getErrorMessage(gpuRes);
      const contError = getErrorMessage(contRes);

      if (!contError && contRes.status === "fulfilled") {
        setContainers(contRes.value.data.data ?? []);
      }

      if (!gpuError && gpuRes.status === "fulfilled") {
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
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to fetch instances";
      const isHostOffline = message.toLowerCase().includes("no gpu host online");
      if (isHostOffline) {
        logger.warn({ msg: message }, "[InstancesPage] Host currently offline");
      } else {
        logger.error(
          { msg: message },
          "[InstancesPage] Critical failure in data initialization",
        );
        toast.error(message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useVisibleInterval(fetchData, 5000, status === "authenticated");

  const activeCount = containers.filter((c) =>
    ["running", "booting"].includes(c.status),
  ).length;
  const lowestRatePaise =
    gpus.length > 0 ? Math.min(...gpus.map((g) => g.price)) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.03em] text-zinc-50">
            Instances
          </h1>
          <p className="mt-1 text-[13px] text-zinc-400">
            Select an available GPU to launch a session, or manage your running
            containers.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs text-zinc-300">
          <span
            className={`h-2 w-2 rounded-full ${
              activeCount > 0 ? "bg-[#65e6a4]" : "bg-zinc-500"
            }`}
          />
          {activeCount > 0
            ? `${activeCount} active session${activeCount === 1 ? "" : "s"}`
            : "No active session"}
        </span>
      </div>

      {/* 3 KPI cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Available GPUs</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {gpus.length}
          </div>
          <div className="mt-1.5 text-xs text-[#65e6a4]">
            {gpus.length > 0 ? "Ready for launch" : "Checking host capacity"}
          </div>
        </div>

        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Active sessions</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {activeCount}
          </div>
          <div className="mt-1.5 text-xs text-zinc-500">
            {containers.length} total recorded
          </div>
        </div>

        <div className="gpu-panel rounded-[14px] p-4">
          <div className="text-xs text-zinc-400">Hourly rate</div>
          <div className="mt-2.5 text-2xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
            {lowestRatePaise !== null
              ? `₹${(lowestRatePaise / 100).toFixed(2)}`
              : "—"}
          </div>
          <div className="mt-1.5 text-xs text-zinc-500">
            Per-minute metered billing
          </div>
        </div>
      </div>

      {/* 2-col layout: 1fr catalog / 1.45fr containers */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.45fr]">
        <section className="gpu-panel rounded-[16px] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-100">
                GPU catalog
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Provision an isolated Jupyter environment with GPU access.
              </p>
            </div>
          </div>
          <GpuCatalog gpus={gpus} loading={loading} onLaunch={fetchData} />
        </section>

        <section className="gpu-panel rounded-[16px] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-100">
                Your containers
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Open Jupyter or stop running containers to end billing.
              </p>
            </div>
          </div>
          <ContainerList
            containers={containers}
            loading={loading}
            onRefresh={fetchData}
          />
        </section>
      </div>
    </div>
  );
}
