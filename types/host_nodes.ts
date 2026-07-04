export interface HostNode {
  id: number;
  tunnelUrl: string;
  gpuName: string | null;
  vramMb: number | null;
  cores: number | null;
  status: string | null;
  lastSeen: Date | null;
}
