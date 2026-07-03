import { CheckCircle2, Circle, Loader2 } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import type { JobStages, JobStatus } from '@/types/job'

const STAGE_KEYS: (keyof JobStages)[] = ['queue', 'validation', 'gpu', 'render', 'packaging']
const STAGE_NAMES = {
  queue: 'In Queue',
  validation: 'Validation',
  gpu: 'GPU Alloc',
  render: 'Rendering',
  packaging: 'Packaging'
}

export function ProgressPipeline({ stages, currentStatus }: { stages: JobStages, currentStatus: JobStatus }) {
  
  const getStageState = (stageName: keyof JobStages) => {
    const p = stages[stageName]
    if (currentStatus === 'failed') return 'failed'
    if (p === 100) return 'done'
    if (p > 0 && p < 100) return 'active'
    
    // If a previous stage isn't done, this is pending
    const idx = STAGE_KEYS.indexOf(stageName)
    if (idx > 0 && stages[STAGE_KEYS[idx - 1]] < 100) return 'pending'
    if (idx === 0 && p === 0 && currentStatus === 'queued') return 'active' // just started queue
    
    return 'pending'
  }

  return (
    <div className="relative">
      {/* Background connecting line */}
      <div className="absolute left-[15px] top-6 bottom-6 w-0.5 bg-white/5 hidden sm:block"></div>

      <div className="space-y-4">
        {STAGE_KEYS.map((key) => {
          const state = getStageState(key)
          const p = stages[key]

          return (
            <div key={key} className="flex gap-4 group">
              <div className="relative z-10 shrink-0 mt-0.5 hidden sm:block">
                {state === 'done' && <CheckCircle2 className="w-8 h-8 text-green-400 bg-black rounded-full" />}
                {state === 'active' && <Loader2 className="w-8 h-8 text-violet-400 animate-spin bg-black rounded-full" />}
                {state === 'pending' && <Circle className="w-8 h-8 text-white/20 bg-black rounded-full" />}
                {state === 'failed' && <Circle className="w-8 h-8 text-red-500 bg-black rounded-full" />}
              </div>

              <div className="flex-1 bg-white/5 border border-white/10 rounded-lg p-3 group-hover:bg-white/10 transition-colors">
                <div className="flex justify-between items-center mb-2">
                  <span className={`text-sm font-medium ${state === 'active' ? 'text-violet-300' : state === 'done' ? 'text-green-300' : 'text-white/60'}`}>
                    {STAGE_NAMES[key]}
                  </span>
                  <span className="text-xs text-white/50">{p}%</span>
                </div>
                <Progress 
                  value={p} 
                  className={`h-1.5 ${state === 'failed' ? 'bg-red-500/20' : 'bg-white/10'}`} 
                  // If we wanted to override the indicator color, we'd need a custom className for the internal progress bar, 
                  // but ShadCN progress defaults to primary color. We can rely on default styles for now.
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
