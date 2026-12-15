import type { LiveGpuInfo } from "@/types/host_nodes";
import { Cpu, Database, Settings } from "lucide-react";

export function GpuStatsCard({ gpu }: { gpu: LiveGpuInfo }) {
  const vramPercent =
    gpu.vram_total_mb > 0
      ? Math.round((gpu.vram_used_mb / gpu.vram_total_mb) * 100)
      : 0;

  return (
    <div className="gpu-panel flex h-full flex-col justify-between rounded-[16px] p-5">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-zinc-100">
              GPU telemetry
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">{gpu.gpu_name}</p>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#0d0d10] px-2.5 py-1">
              <Cpu className="h-3.5 w-3.5 text-zinc-400" />
              <span className="tabular-nums text-zinc-200">
                {gpu.cores} Cores
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#0d0d10] px-2.5 py-1">
              <Settings className="h-3.5 w-3.5 text-zinc-400" />
              <span className="text-zinc-200">Driver {gpu.driver_version}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2.5 rounded-[12px] border border-zinc-800 bg-[#0d0d10] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
            <Database className="h-3.5 w-3.5 text-zinc-400" />
            VRAM Usage
          </span>
          <span className="font-mono font-semibold tabular-nums text-zinc-100">
            {vramPercent}%
          </span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
          <div
            className={`h-full rounded-full transition-all ${
              vramPercent >= 85
                ? "bg-red-400"
                : vramPercent >= 50
                  ? "bg-amber-400"
                  : "bg-gradient-to-r from-[#65e6a4] to-[#a5a5ff]"
            }`}
            style={{ width: `${Math.max(3, vramPercent)}%` }}
          />
        </div>

        <div className="text-right font-mono text-[11px] tabular-nums text-zinc-500">
          {(gpu.vram_used_mb / 1024).toFixed(1)} GB /{" "}
          {(gpu.vram_total_mb / 1024).toFixed(1)} GB
        </div>
      </div>
    </div>
  );
}
