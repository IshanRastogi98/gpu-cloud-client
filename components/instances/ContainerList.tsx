"use client";

import type { Container } from "@/types/container";
import { Skeleton } from "@/components/ui/skeleton";
import { ContainerCard } from "./ContainerCard";

export function ContainerList({
  containers,
  loading,
  onRefresh,
}: {
  containers: Container[];
  loading: boolean;
  onRefresh: () => void;
}) {
  if (loading && containers.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-[12px] bg-zinc-900" />
        ))}
      </div>
    );
  }

  if (containers.length === 0) {
    return (
      <div className="rounded-[12px] border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
        You have no active containers. Launch one from the catalog.
      </div>
    );
  }

  return (
    <div className="space-y-3">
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
