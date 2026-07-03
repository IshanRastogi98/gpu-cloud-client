export interface GpuInfo {
  name:          string
  memoryTotal:   number   // MB
  memoryUsed:    number   // MB
  temperature:   number   // °C
  gpuUsage:      number   // %
  driverVersion: string
  powerDraw:     number   // W
}

export interface GpuSpec {
  name:  string
  cores: number
  price: number   // $/hr
}

export interface SystemInfo {
  uptime: string
  ram:    string
  disk:   string
  cpu:    string
  cuda:   string
}
