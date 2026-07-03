export type ContainerStatus = 'running' | 'stopped' | 'deleted'

export interface Container {
  containerName: string
  gpu:           string
  status:        ContainerStatus
  hoursUsed:     number
  cost:          number
  createdAt:     string
  jupyterPort:   number | null
}
