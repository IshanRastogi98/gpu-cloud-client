import type { Container } from '@/types/container'
import { Card, CardContent } from '@/components/ui/card'
import { Badge }             from '@/components/ui/badge'
import { Box, Clock, DollarSign, ExternalLink } from 'lucide-react'
import { ContainerActions }  from './ContainerActions'
import { Button }            from '@/components/ui/button'

export function ContainerCard({
  container,
  onActionComplete
}: {
  container: Container
  onActionComplete: () => void
}) {
  const isRunning = container.status === 'running'
  
  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm overflow-hidden hover:border-white/20 transition-colors">
      <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        
        {/* Left Info */}
        <div className="space-y-3 flex-1">
          <div className="flex items-center gap-3">
            <Box className="w-5 h-5 text-violet-400" />
            <span className="font-bold text-white text-lg">{container.containerName}</span>
            <Badge 
              variant="outline" 
              className={
                isRunning 
                  ? 'border-green-500/50 text-green-400 bg-green-500/10' 
                  : 'border-yellow-500/50 text-yellow-400 bg-yellow-500/10'
              }
            >
              {container.status}
            </Badge>
          </div>
          
          <div className="flex items-center gap-6 text-sm text-white/60">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-white/80">GPU:</span> {container.gpu}
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-blue-400" />
              <span>{container.hoursUsed.toFixed(1)} hrs</span>
            </div>
            <div className="flex items-center gap-1.5">
              <DollarSign className="w-4 h-4 text-green-400" />
              <span>${container.cost.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex flex-wrap items-center gap-3">
          {isRunning && container.tunnelUrl && (
            <Button 
              variant="outline" 
              className="border-violet-500/50 text-violet-300 hover:bg-violet-500/10 hover:text-violet-200"
              onClick={() => window.open(container.tunnelUrl!, '_blank')}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Jupyter
            </Button>
          )}
          
          <ContainerActions 
            containerId={container.containerId} 
            status={container.status} 
            onComplete={onActionComplete} 
          />
        </div>
      </CardContent>
      {isRunning && (
        <div className="bg-yellow-500/10 border-t border-yellow-500/20 p-3 text-sm text-yellow-200 text-center font-medium">
          ⚠️ Ephemeral Storage Only. Max 2GB. You MUST download your files before stopping the instance, or they will be permanently lost.
        </div>
      )}
    </Card>
  )
}
