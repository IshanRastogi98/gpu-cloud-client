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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-48 rounded-xl bg-white/5" />
        ))}
      </div>
    );
  }

  if (gpus.length === 0) {
    return (
      <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
        No GPUs currently available. Check back later.
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {gpus?.map((gpu) => (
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
