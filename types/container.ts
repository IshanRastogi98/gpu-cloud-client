export type ContainerStatus = "booting" | "running" | "stopped" | "failed";

export interface Container {
  id: number;
  email: string;
  containerId: string | null;
  containerName: string;
  tunnelUrl: string | null;
  jupyterToken: string | null;
  gpu: string;
  status: ContainerStatus;
  hoursUsed: number;
  cost: number;
  startedAt: string | null;
  stoppedAt: string | null;
  warningSent: boolean | null;
}
