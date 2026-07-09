import type { GpuSpec } from "@/types/gpu";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Cpu, DollarSign } from "lucide-react";

export function GpuCard({
  gpu,
  onSelect,
}: {
  gpu: GpuSpec | null;
  onSelect: () => void;
}) {
  if (!gpu) return null;

  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm overflow-hidden flex flex-col hover:border-violet-500/50 transition-colors">
      <CardHeader className="border-b border-white/5 pb-4">
        <CardTitle className="text-xl font-bold text-white tracking-tight">
          {gpu.name}
        </CardTitle>
      </CardHeader>

      <CardContent className="pt-6 flex-1 space-y-4">
        <div className="flex items-center gap-3 text-white/70">
          <Cpu className="w-5 h-5 text-violet-400" />
          <span className="font-medium">
            {gpu.cores.toLocaleString()} CUDA Cores
          </span>
        </div>

        <div className="flex items-center gap-3 text-white/70">
          <DollarSign className="w-5 h-5 text-green-400" />
          <span className="font-medium text-lg text-white">
            ${gpu.price.toFixed(2)}{" "}
            <span className="text-sm text-white/50 font-normal">/ hr</span>
          </span>
        </div>
      </CardContent>

      <CardFooter className="pt-4 border-t border-white/5">
        <Button
          onClick={onSelect}
          className="w-full bg-violet-600 hover:bg-violet-500 text-white"
        >
          Select Instance
        </Button>
      </CardFooter>
    </Card>
  );
}
