"use client";

import type { Container } from "@/types/container";
import { Skeleton } from "@/components/ui/skeleton";
import { ContainerCard } from "./ContainerCard";

export function ContainerList({
  containers,
  loading,
  onRefresh,
}: {
  containers: Container[] | [];
  loading: boolean;
  onRefresh: () => void;
}) {
  if (loading && containers.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <Skeleton
            key={`${i}`}
            className="h-32 w-full rounded-xl bg-white/5"
          />
        ))}
      </div>
    );
  }

  if (containers.length === 0) {
    return (
      <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
        You have no active containers. Launch one from the catalog below.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {containers.map((container) => (
        <ContainerCard
          key={container.containerId ?? container.id?.toString()}
          container={container}
          onActionComplete={onRefresh}
        />
      ))}
    </div>
  );
}
