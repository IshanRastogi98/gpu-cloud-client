export interface StorageFile {
  name:       string
  size:       number   // bytes
  key:        string   // R2 object key
  uploadedAt: string
}

export interface StorageUsage {
  usedMb:  number
  limitMb: number    // from MAX_STORAGE_MB env
  files:   StorageFile[]
}
