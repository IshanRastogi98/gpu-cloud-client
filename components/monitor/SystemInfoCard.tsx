import type { LiveSystemInfo } from "@/types/host_nodes";
import { Skeleton } from "@/components/ui/skeleton";

export function SystemInfoCard({
  info,
  loading,
}: {
  info?: LiveSystemInfo | null;
  loading: boolean;
}) {
  if (loading && !info) {
    return <Skeleton className="h-56 w-full rounded-[16px] bg-zinc-900" />;
  }

  if (!info) {
    return (
      <div className="gpu-panel flex h-full items-center justify-center rounded-[16px] p-6 text-sm text-zinc-500">
        System info unavailable.
      </div>
    );
  }

  const usedRamGb = Math.round((info.total_ram - info.free_ram) / 1024 ** 3);
  const totalRamGb = Math.round(info.total_ram / 1024 ** 3);

  const rows = [
    { label: "Platform", value: `${info.platform} (${info.arch})` },
    { label: "Logical cores", value: `${info.cpus} cores` },
    { label: "System RAM", value: `${usedRamGb} / ${totalRamGb} GB` },
    { label: "Host uptime", value: `${Math.round(info.uptime / 3600)}h` },
  ];

  return (
    <div className="gpu-panel flex h-full flex-col justify-between rounded-[16px] p-5">
      <div className="mb-3">
        <h3 className="text-[15px] font-semibold text-zinc-100">
          System health
        </h3>
        <p className="mt-0.5 text-xs text-zinc-500">
          Host hardware &amp; runtime environment
        </p>
      </div>

      <div className="divide-y divide-zinc-800/80">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between py-2.5 text-xs"
          >
            <span className="text-zinc-400">{row.label}</span>
            <span className="font-mono font-medium tabular-nums text-zinc-100">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
