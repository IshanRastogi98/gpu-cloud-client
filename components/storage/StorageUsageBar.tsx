export function StorageUsageBar({
  usedMb,
  limitMb,
}: {
  usedMb: number;
  limitMb: number;
}) {
  const pct = limitMb > 0 ? Math.min(100, (usedMb / limitMb) * 100) : 0;
  const isNearLimit = pct >= 85;

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xl font-bold tracking-[-0.03em] tabular-nums text-zinc-50">
          {usedMb.toFixed(1)} MB
        </span>
        <span className="text-xs tabular-nums text-zinc-500">
          of {limitMb} MB ({Math.round(pct)}%)
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
        <div
          className={`h-full rounded-full transition-all ${
            isNearLimit
              ? "bg-amber-400"
              : "bg-gradient-to-r from-[#65e6a4] to-[#a5a5ff]"
          }`}
          style={{ width: `${Math.max(pct > 0 ? 3 : 0, pct)}%` }}
        />
      </div>
    </div>
  );
}
