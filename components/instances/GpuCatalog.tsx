"use client";

import { useState } from "react";
import type { GpuSpec } from "@/types/gpu";
import { Skeleton } from "@/components/ui/skeleton";
import { GpuCard } from "./GpuCard";
import { LaunchModal } from "./LaunchModal";

export function GpuCatalog({
  gpus,
  loading,
  onLaunch,
}: {
  gpus: GpuSpec[];
  loading: boolean;
  onLaunch: () => void;
}) {
  const [selectedGpu, setSelectedGpu] = useState<GpuSpec | null>(null);

  if (loading && gpus.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-44 rounded-[14px] bg-zinc-900" />
        ))}
      </div>
    );
  }

  if (gpus.length === 0) {
    return (
      <div className="rounded-[12px] border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
        No GPUs currently available. Check back later.
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3">
        {gpus.map((gpu) => (
          <GpuCard
            key={gpu.name}
            gpu={gpu}
            onSelect={() => setSelectedGpu(gpu)}
          />
        ))}
      </div>

      <LaunchModal
        gpu={selectedGpu}
        isOpen={!!selectedGpu}
        onClose={() => setSelectedGpu(null)}
        onSuccess={() => {
          setSelectedGpu(null);
          onLaunch();
        }}
      />
    </>
  );
}
