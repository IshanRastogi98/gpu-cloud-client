import type { GpuInfo } from '@/types/gpu'
import { Card, CardContent } from '@/components/ui/card'
import { Zap, Thermometer, Database } from 'lucide-react'
import { Progress } from '@/components/ui/progress'

export function GpuStatsCard({ gpu }: { gpu: GpuInfo }) {
  const vramPercent = (gpu.memoryUsed / gpu.memoryTotal) * 100
  const utilPercent = gpu.gpuUsage

  // Color logic based on thresholds
  const getTempColor = (temp: number) => {
    if (temp < 60) return 'text-green-400'
    if (temp < 80) return 'text-yellow-400'
    return 'text-red-400'
  }

  const getUtilColorClass = (p: number) => {
    if (p < 50) return '[&>div]:bg-green-500'
    if (p < 85) return '[&>div]:bg-yellow-500'
    return '[&>div]:bg-red-500'
  }

  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
          <div>
            <h3 className="text-xl font-bold text-white tracking-tight">{gpu.name}</h3>
          </div>
          
          <div className="flex items-center gap-6 text-sm bg-black/20 p-3 rounded-lg border border-white/5">
            <div className="flex items-center gap-2">
              <Thermometer className={`w-4 h-4 ${getTempColor(gpu.temperature)}`} />
              <span className="text-white font-medium">{gpu.temperature}°C</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" />
              <span className="text-white font-medium">{gpu.powerDraw}W</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Utilization Bar */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-white/70 font-medium">Compute Utilization</span>
              <span className="text-white font-medium">{utilPercent}%</span>
            </div>
            <Progress 
              value={utilPercent} 
              className={`h-2.5 bg-white/10 ${getUtilColorClass(utilPercent)}`} 
            />
          </div>

          {/* VRAM Bar */}
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <div className="flex items-center gap-2 text-white/70 font-medium">
                <Database className="w-4 h-4 text-blue-400" /> VRAM Usage
              </div>
              <span className="text-white font-medium">{Math.round(vramPercent)}%</span>
            </div>
            <Progress 
              value={vramPercent} 
              className={`h-2.5 bg-white/10 ${getUtilColorClass(vramPercent)}`} 
            />
            <div className="text-xs text-white/40 text-right">
              {(gpu.memoryUsed / 1024).toFixed(1)}GB / {(gpu.memoryTotal / 1024).toFixed(1)}GB
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
