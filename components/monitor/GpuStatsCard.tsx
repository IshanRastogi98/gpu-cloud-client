import type { LiveGpuInfo } from "@/types/host_nodes";
import { Card, CardContent } from "@/components/ui/card";
import { Zap, Database, Cpu, Settings } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export function GpuStatsCard({ gpu }: { gpu: LiveGpuInfo }) {
  const vramPercent = (gpu.vram_used_mb / gpu.vram_total_mb) * 100;

  const getUtilColorClass = (p: number) => {
    if (p < 50) return "[&>div]:bg-green-500";
    if (p < 85) return "[&>div]:bg-yellow-500";
    return "[&>div]:bg-red-500";
  };

  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm h-full">
      <CardContent className="p-6 h-full flex flex-col justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
          <div>
            <h3 className="text-xl font-bold text-white tracking-tight">
              {gpu.gpu_name}
            </h3>
          </div>

          <div className="flex items-center gap-6 text-sm bg-black/20 p-3 rounded-lg border border-white/5">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-violet-400" />
              <span className="text-white font-medium">{gpu.cores} Cores</span>
            </div>
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-gray-400" />
              <span className="text-white font-medium">
                Driver {gpu.driver_version}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 mt-auto">
          {/* VRAM Bar */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <div className="flex items-center gap-2 text-white/70 font-medium">
                <Database className="w-4 h-4 text-blue-400" /> VRAM Usage
              </div>
              <span className="text-white font-medium">
                {Math.round(vramPercent)}%
              </span>
            </div>
            <Progress
              value={vramPercent}
              className={`h-2.5 bg-white/10 ${getUtilColorClass(vramPercent)}`}
            />
            <div className="text-xs text-white/40 text-right">
              {(gpu.vram_used_mb / 1024).toFixed(1)}GB /{" "}
              {(gpu.vram_total_mb / 1024).toFixed(1)}GB
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
