import type { LiveSystemInfo } from '@/types/host_nodes'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Server, Cpu, HardDrive, Clock } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

export function SystemInfoCard({ info, loading }: { info?: LiveSystemInfo | null, loading: boolean }) {
  if (loading && !info) {
    return <Skeleton className="h-[280px] w-full rounded-xl bg-white/5" />
  }

  if (!info) {
    return (
      <Card className="bg-white/5 border-white/10 h-full">
        <CardContent className="p-6 h-full flex items-center justify-center text-white/40">
          System info unavailable.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm h-full">
      <CardHeader className="border-b border-white/5 pb-4">
        <CardTitle className="text-xl font-bold text-white flex items-center gap-2">
          <Server className="w-5 h-5 text-violet-400" />
          System Info
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2 text-white/70 mb-1 font-medium">
            <Cpu className="w-4 h-4" /> Processor
          </div>
          <div className="text-white text-base">{info.platform} {info.arch}</div>
          <div className="text-white/60 text-xs">{info.cpus} Logical Cores</div>
        </div>

        <div className="space-y-1 text-sm pt-4 border-t border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/70 font-medium">
              <Server className="w-4 h-4" /> System RAM
            </div>
            <div className="text-white text-right">
              {Math.round((info.total_ram - info.free_ram) / (1024 ** 3))} / {Math.round(info.total_ram / (1024 ** 3))} GB
            </div>
          </div>
        </div>

        <div className="space-y-1 text-sm pt-4 border-t border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/70 font-medium">
              <Clock className="w-4 h-4" /> Uptime
            </div>
            <div className="text-white">{Math.round(info.uptime / 3600)}h</div>
          </div>
        </div>

      </CardContent>
    </Card>
  )
}
