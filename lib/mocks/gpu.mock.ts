import type { GpuInfo, GpuSpec, SystemInfo } from "@/types/gpu";
import type { Container } from "@/types/container";
import type { Job } from "@/types/job";
import { ok } from "@/types/api";

// ---------------------------------------------------------------------------
// Static mock data — typed against real interfaces so TypeScript catches drift
// ---------------------------------------------------------------------------

export const MOCK_GPU_INFO: GpuInfo = {
  name: "RTX 4090 (mock)",
  memoryTotal: 24576,
  memoryUsed: 4200,
  temperature: 52,
  gpuUsage: 34,
  driverVersion: "535.86.10",
  powerDraw: 180.5,
};

export const MOCK_AVAILABLE_GPUS: GpuSpec[] = [
  { name: "RTX 4090", cores: 16384, price: 24.0 },
  { name: "RTX 3090", cores: 10496, price: 3.0 },
  { name: "A100", cores: 6912, price: 32.0 },
];

const MOCK_SYSTEM_INFO: SystemInfo = {
  uptime: "2d 4h 30m",
  ram: "64 GB",
  disk: "2000 GB",
  cpu: "Intel Core i9-13900K",
  cuda: "12.4",
};

const MOCK_CONTAINERS: Container[] = [
  {
    id: 1,
    email: "demo@gpucloud.dev",
    containerId: "mock-12345",
    containerName: "gpu-mock-abc123",
    tunnelUrl: "https://mock.trycloudflare.com",
    jupyterToken: "mock-token-xyz123",
    gpu: "RTX 4090",
    status: "running",
    hoursUsed: 1.5,
    cost: 36.0,
    startedAt: new Date().toISOString(),
    stoppedAt: null,
    warningSent: false,
  },
];

const MOCK_JOBS: Job[] = [
  {
    id: 1,
    email: "demo@gpucloud.dev",
    jobName: "Sample Render",
    fileSize: 24 * 1024 * 1024, // 24 MB mock
    jobType: "Video Rendering",
    status: "processing",
    progress: 62,
    stages: { queue: 100, validation: 100, gpu: 100, render: 62, packaging: 0 },
    inputUrl: "https://r2.example.com/input.mp4",
    outputUrl: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
    updatedAt: new Date().toISOString(),
    downloadedAt: null,
  },
];

// ---------------------------------------------------------------------------
// Mock response map — narrowing ensures unknown paths are caught at compile time
// ---------------------------------------------------------------------------

const MOCK_RESPONSES = {
  "/gpu-info": () => ok(MOCK_GPU_INFO, "GPU info fetched"),
  "/available-gpus": () => ok(MOCK_AVAILABLE_GPUS, "Available GPUs fetched"),
  "/system-info": () => ok(MOCK_SYSTEM_INFO, "System info fetched"),
  "/containers": () => ok(MOCK_CONTAINERS, "Containers fetched"),
  "/jobs": () => ok(MOCK_JOBS, "Jobs fetched"),
} as const;

export type MockPath = keyof typeof MOCK_RESPONSES;

export function getMockResponse(path: string): Response {
  const handler = MOCK_RESPONSES[path as MockPath];

  if (!handler) {
    return Response.json(
      {
        success: false,
        status: 404,
        message: `Mock not found for path: ${path}`,
      },
      { status: 404 },
    );
  }

  const body = handler();
  return Response.json(body, { status: body.status });
}
