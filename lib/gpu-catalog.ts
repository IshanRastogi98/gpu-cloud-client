import type { GpuSpec } from '@/types'

export const GPU_CATALOG: Record<string, GpuSpec> = {
  'RTX 2050': { name: 'RTX 2050', cores: 2048,  price: 0.50  },
  'RTX 2060': { name: 'RTX 2060', cores: 1920,  price: 0.75  },
  'RTX 3060': { name: 'RTX 3060', cores: 3584,  price: 1.00  },
  'RTX 3090': { name: 'RTX 3090', cores: 10496, price: 3.00  },
  'RTX 4060': { name: 'RTX 4060', cores: 3072,  price: 1.50  },
  'RTX 4090': { name: 'RTX 4090', cores: 16384, price: 24.00 },
  'A100':     { name: 'A100',     cores: 6912,  price: 32.00 },
  'H100':     { name: 'H100',     cores: 14080, price: 45.00 },
}

// Flat name → price map for quick billing lookups
export const GPU_PRICES: Record<string, number> = Object.fromEntries(
  Object.entries(GPU_CATALOG).map(([name, spec]) => [name, spec.price])
)

export const GPU_NAMES = Object.keys(GPU_CATALOG)
