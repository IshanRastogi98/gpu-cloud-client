export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading workspace">
      <div className="space-y-2">
        <div className="h-7 w-40 animate-pulse rounded-lg bg-zinc-800/80" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-zinc-900" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-[16px] border border-zinc-800 bg-[#121216]"
          />
        ))}
      </div>

      <div className="h-72 animate-pulse rounded-[16px] border border-zinc-800 bg-[#121216]" />
    </div>
  );
}
