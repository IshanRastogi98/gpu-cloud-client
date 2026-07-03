import { Progress } from '@/components/ui/progress'
import { AlertCircle } from 'lucide-react'

export function StorageUsageBar({ usedMb, maxMb }: { usedMb: number, maxMb: number }) {
  const percentage = Math.min((usedMb / maxMb) * 100, 100)
  const isNearLimit = percentage >= 90
  const isOverLimit = percentage >= 100

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center text-sm">
        <span className="text-white/70">
          <strong className="text-white">{usedMb.toFixed(2)} MB</strong> used
        </span>
        <span className="text-white/50">{maxMb} MB total</span>
      </div>
      
      <Progress 
        value={percentage} 
        className={`h-2.5 bg-white/10 [&>div]:transition-all ${isOverLimit ? '[&>div]:bg-red-500' : isNearLimit ? '[&>div]:bg-yellow-500' : '[&>div]:bg-violet-500'}`} 
      />
      
      {isNearLimit && !isOverLimit && (
        <div className="flex items-center gap-2 text-yellow-400 text-sm mt-2">
          <AlertCircle className="w-4 h-4" />
          <span>You are approaching your storage limit. Delete unused files to free up space.</span>
        </div>
      )}

      {isOverLimit && (
        <div className="flex items-center gap-2 text-red-400 text-sm mt-2">
          <AlertCircle className="w-4 h-4" />
          <span>Storage limit reached! You cannot upload new files until space is cleared.</span>
        </div>
      )}
    </div>
  )
}
