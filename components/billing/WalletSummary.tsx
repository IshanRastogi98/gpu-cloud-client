import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Plus, Info, AlertTriangle } from "lucide-react";

export default function WalletSummary({
  balance,
  debtPaise = 0,
  usedComputeMinutes,
  loading,
  onTopUp,
}: {
  balance: number;
  debtPaise?: number;
  usedComputeMinutes: number;
  loading: boolean;
  onTopUp: () => void;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-44 rounded-[16px] bg-zinc-900" />
        ))}
      </div>
    );
  }

  const isNegative = balance < 0 || debtPaise > 0;
  const usedHours = usedComputeMinutes / 60;
  const progressPct = Math.min(100, Math.round((usedHours / 20) * 100));

  return (
    <div className="space-y-4">
      {debtPaise > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span>
              Outstanding balance of{" "}
              <strong className="font-mono tabular-nums text-red-100">
                ₹{(debtPaise / 100).toFixed(2)}
              </strong>{" "}
              must be settled before starting containers or jobs. Top-ups
              automatically clear debt first.
            </span>
          </div>
          <Button
            onClick={onTopUp}
            size="sm"
            className="h-7 rounded-lg bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Settle debt
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          className={`gpu-panel flex flex-col justify-between rounded-[16px] p-5 ${
            isNegative ? "border-red-500/40" : "border-zinc-800"
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-zinc-400">
                Available balance
              </span>
              <Button
                onClick={onTopUp}
                size="sm"
                className="h-8 gap-1.5 rounded-[9px] bg-zinc-100 px-3 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Add credits
              </Button>
            </div>

            <div
              className={`mt-3 text-3xl font-bold tracking-[-0.04em] tabular-nums ${
                balance < 0 ? "text-red-400" : "text-zinc-50"
              }`}
            >
              ₹{(balance / 100).toFixed(2)}
            </div>
          </div>

          <p className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-[11px] text-zinc-400">
            <Info className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <span>Minimum balance for container startup is ₹50 (2hr cap)</span>
          </p>
        </div>

        <div className="gpu-panel flex flex-col justify-between rounded-[16px] p-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium text-zinc-400">
                Used compute
              </span>
              <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-[11px] text-zinc-400">
                Closed containers
              </span>
            </div>

            <div className="mt-3 text-3xl font-bold tracking-[-0.04em] tabular-nums text-zinc-50">
              {usedHours.toFixed(2)}{" "}
              <span className="text-lg font-medium text-zinc-400">hrs</span>
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#65e6a4] to-[#a5a5ff]"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
            <div className="text-[11px] text-zinc-500">
              Includes billed duration for completed containers
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
