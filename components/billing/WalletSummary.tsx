import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { DollarSign, TimerIcon, InfoIcon, PlusCircle } from "lucide-react";

export default function WalletSummary({
  balance,
  usedComputeMinutes,
  loading,
  onTopUp,
}: {
  balance: number;
  usedComputeMinutes: number;
  loading: boolean;
  onTopUp: () => void;
}) {
  if (loading || balance === null) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl bg-white/5" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card
        className={`bg-white/5 border-${balance < 0 ? "red" : "green"}-500/30 shadow-[0_0_15px_rgba(239,68,68,0.05)]`}
      >
        <CardContent className="p-6">
          <div className={`flex items-center gap-1 text-white mb-2`}>
            <DollarSign className="w-6 h-6" />
            <h3 className="font-semibold text-lg">Wallet Balance</h3>
          </div>
          <div
            className={`text-3xl font-bold text-${balance < 0 ? "red" : "green"}-400 mt-4`}
          >
            <span className="text-gray-200 text-3xl tracking-tighter">₹</span>
            <span className="tracking-wide ml-1">
              {(balance / 100).toFixed(2)}
            </span>
          </div>
          <p className="text-xs text-yellow-800 bg-yellow-300/90 mt-2 px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
            <InfoIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Minimum balance for container startup is ₹50 (2hr session cost)</span>
          </p>
          <Button
            onClick={onTopUp}
            className="mt-4 bg-violet-600 hover:bg-violet-500 text-white rounded-xl h-9 px-4 text-sm font-medium flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            Top Up
          </Button>
        </CardContent>
      </Card>

      {/* <Card className="bg-white/5 border-white/10">
        <CardContent className="p-6">
          <div className="flex items-center gap-3 text-white/70 mb-2">
            <DollarSign className="w-5 h-5" />
            <h3 className="font-semibold">Total Spent</h3>
          </div>
          <div className="text-3xl font-bold text-white mt-4">
            ${overview.spent.toFixed(2)}
          </div>
          <p className="text-sm text-white/50 mt-1">Lifetime payments</p>
        </CardContent>
      </Card> */}

      <Card className="bg-white/5 border-white/10">
        <CardContent className="p-6">
          <div className={`flex items-center gap-1 text-white mb-2`}>
            <TimerIcon className="w-6 h-6" />
            <h3 className="font-semibold text-lg">Used Compute</h3>
          </div>
          <div className="text-3xl font-bold text-white mt-4">
            <span className="tracking-wide">
              {(usedComputeMinutes / 60).toFixed(2)}
            </span>{" "}
            <span className="text-gray-300 text-2xl tracking-tighter">
              Hours
            </span>
          </div>
          <p className="text-xs text-yellow-800 bg-yellow-300/90  mt-2 px-2 py-0.5 rounded-full flex items-center gap-1 w-fit">
            <InfoIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Includes only closed containers</span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
