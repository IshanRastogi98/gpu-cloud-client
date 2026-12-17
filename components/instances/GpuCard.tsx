import type { GpuSpec } from "@/types/gpu";
import { Button } from "@/components/ui/button";
import { Cpu } from "lucide-react";

export function GpuCard({
  gpu,
  onSelect,
}: {
  gpu: GpuSpec | null;
  onSelect: () => void;
}) {
  if (!gpu) return null;

  return (
    <div className="flex flex-col justify-between rounded-[14px] border border-zinc-800 bg-[#0d0d10] p-4 transition-colors hover:border-zinc-600">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[15px] font-semibold tracking-tight text-zinc-100">
            {gpu.name}
          </h3>
          <span className="rounded-full border border-[#65e6a4]/30 bg-[#65e6a4]/10 px-2 py-0.5 text-[11px] font-medium text-[#65e6a4]">
            Available
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
          <Cpu className="h-3.5 w-3.5 text-zinc-500" />
          <span className="tabular-nums">
            {gpu.cores.toLocaleString()}{" "}
            {["cpu", "disabled", "only"].some((k) =>
              gpu.name.toLowerCase().includes(k),
            )
              ? "Cores"
              : "CUDA Cores"}
          </span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3.5">
        <div className="whitespace-nowrap tabular-nums">
          <span className="text-lg font-bold text-zinc-100">
            ₹{(gpu.price / 100).toFixed(2)}
          </span>
          <span className="ml-1 text-xs text-zinc-500">/ hr</span>
        </div>

        <Button
          onClick={onSelect}
          size="sm"
          className="h-8 shrink-0 rounded-[9px] bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
        >
          Select Instance
        </Button>
      </div>
    </div>
  );
}
