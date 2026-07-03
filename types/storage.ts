export interface StorageFile {
  name: string;
  size: number; // bytes
  key: string; // R2 object key
  uploadedAt: string;
  jobName?: string;
  jobType?: string;
}

export type BucketId = 'uploads' | 'results' | 'general';
export type BucketName = 'Uploads' | 'Results' | 'General';

export interface BucketStorage {
  bucketName: BucketName;
  bucketId:   BucketId;
  usedMb:     number;
  limitMb:    number;
  files:      StorageFile[];
}

export interface StorageUsage {
  buckets: BucketStorage[];
}
