export interface HostNode {
  id: number;
  tunnelUrl: string;
  gpuName: string | null;
  vramMb: number | null;
  cores: number | null;
  status: string | null;
  lastSeen: Date | null;
}

export interface LiveSystemInfo {
  platform: string;
  arch: string;
  uptime: number;
  total_ram: number;
  free_ram: number;
  cpus: number;
}

export interface LiveGpuInfo {
  gpu_name: string;
  vram_total_mb: number;
  vram_used_mb: number;
  cores: number;
  driver_version: string;
}

export interface LiveContainerInfo {
  id: string;
  image: string;
  state: string;
  ports: string;
  mounts: string;
}

export interface LiveHostNode extends HostNode {
  ok: boolean;
  system?: LiveSystemInfo | null;
  gpuInfo?: LiveGpuInfo | null;
  gpuAvailable?: boolean | null;
  containers?: LiveContainerInfo[] | null;
}
