export type ContainerStatus = 'booting' | 'running' | 'stopped' | 'failed'

export interface Container {
  id: number
  containerId: string | null
  containerName: string
  tunnelUrl: string | null
  gpu: string
  status: ContainerStatus
  hoursUsed: number
  cost: number
  startedAt: string | null
}
