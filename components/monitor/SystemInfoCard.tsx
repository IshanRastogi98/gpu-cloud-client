import type { SystemInfo } from '@/types/gpu'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Server, Cpu, HardDrive, Clock } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

export function SystemInfoCard({ info, loading }: { info: SystemInfo | null, loading: boolean }) {
  if (loading && !info) {
    return <Skeleton className="h-96 w-full rounded-xl bg-white/5" />
  }

  if (!info) {
    return (
      <Card className="bg-white/5 border-white/10">
        <CardContent className="p-6 text-center text-white/40">
          System info unavailable.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm">
      <CardHeader className="border-b border-white/5 pb-4">
        <CardTitle className="text-xl font-bold text-white flex items-center gap-2">
          <Server className="w-5 h-5 text-violet-400" />
          Host Node
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-6">
        
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2 text-white/70 mb-1 font-medium">
            <Cpu className="w-4 h-4" /> CPU
          </div>
          <div className="text-white text-base">{info.cpu}</div>
        </div>

        <div className="space-y-1 text-sm pt-4 border-t border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/70 font-medium">
              <Server className="w-4 h-4" /> System RAM
            </div>
            <div className="text-white">{info.ram}</div>
          </div>
        </div>

        <div className="space-y-1 text-sm pt-4 border-t border-white/5">
          <div className="flex items-center gap-2 text-white/70 mb-1 font-medium">
            <HardDrive className="w-4 h-4" /> Cuda Version
          </div>
          <div className="text-white">{info.cuda}</div>
        </div>

        <div className="space-y-1 text-sm pt-4 border-t border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white/70 font-medium">
              <Clock className="w-4 h-4" /> Uptime
            </div>
            <div className="text-white">{info.uptime}</div>
          </div>
        </div>

      </CardContent>
    </Card>
  )
}
