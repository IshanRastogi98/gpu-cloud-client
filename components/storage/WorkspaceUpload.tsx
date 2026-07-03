'use client'

import { logger } from "@/lib/logger";
import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Upload, FilePlus } from 'lucide-react'
import { toast }  from 'sonner'
import axios, { AxiosError } from 'axios'
import type { ApiResponse } from '@/types/api'
import { FileUploader } from '@/components/jobs/FileUploader'

export function WorkspaceUpload({
  onUploadComplete,
  disabled
}: {
  onUploadComplete: () => void
  disabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const handleUpload = async () => {
    if (!file) return toast.error('Please select a file')

    setUploading(true)
    setProgress(10)

    try {
      // 1. Get Presigned URL
      const preRes = await axios.post<ApiResponse<{ uploadUrl: string }>>(  '/api/upload/presign', {
        fileName: file.name,
        fileSize: file.size,
        context: 'workspace' as const,
      })
      if (!preRes.data?.success || !preRes.data?.data) {
        throw new Error(preRes.data?.message || 'Failed to get upload URL')
      }
      
      const { uploadUrl } = preRes.data.data

      setProgress(30)

      // 2. Upload directly to R2
      const xhr = new XMLHttpRequest()
      await new Promise<void>((resolve, reject) => {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const p = (e.loaded / e.total) * 70 // remaining 30-100%
            setProgress(30 + p)
          }
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve()
          else reject(new Error('Upload to R2 failed'))
        }
        xhr.onerror = () => reject(new Error('Upload network error'))
        xhr.open('PUT', uploadUrl)
        xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
        xhr.send(file)
      })

      // In a real app we'd also call POST /api/storage/files to save metadata
      
      setProgress(100)
      toast.success('File uploaded to workspace successfully!')
      
      setFile(null)
      setOpen(false)
      onUploadComplete()

    } catch (err: any) {
      logger.error({ err: err }, '[WorkspaceUpload]');
      if (axios.isAxiosError(err)) {
        const axiosError = err as AxiosError<ApiResponse>
        toast.error(axiosError.response?.data?.message || 'An error occurred during upload')
      } else {
        toast.error(err.message || 'An error occurred during upload')
      }
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => {
      if (!uploading) setOpen(o)
    }}>
      <DialogTrigger render={<Button disabled={disabled} className="bg-violet-600 hover:bg-violet-500 text-white gap-2"><Upload className="w-4 h-4" />Upload File</Button>} />
      <DialogContent className="bg-[#12121a] border-white/10 text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Workspace File</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <FileUploader 
            file={file} 
            onFileChange={setFile} 
            disabled={uploading} 
            progress={progress}
            maxSizeMb={5}
          />

          <div className="pt-4 flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={uploading} className="text-white/70 hover:bg-white/5 hover:text-white">
              Cancel
            </Button>
            <Button onClick={handleUpload} disabled={uploading || !file} className="bg-violet-600 hover:bg-violet-500 text-white">
              {uploading ? 'Uploading...' : 'Confirm Upload'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
