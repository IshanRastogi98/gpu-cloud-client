import { useState } from 'react'
import type { StorageFile } from '@/types/storage'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDistanceToNow } from 'date-fns'
import { FileIcon, Trash2, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export function FileTable({
  files,
  loading,
  onFileDeleted
}: {
  files: StorageFile[]
  loading: boolean
  onFileDeleted: () => void
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleDelete = async (key: string) => {
    if (!confirm('Are you sure you want to delete this file? It may break jobs depending on it.')) return
    
    setDeletingId(key)
    try {
      // In a real implementation this would call DELETE /api/storage/files/:id
      // We mock it for the prototype
      await new Promise(r => setTimeout(r, 600))
      toast.success('File deleted successfully')
      onFileDeleted()
    } catch (err) {
      toast.error('Failed to delete file')
    } finally {
      setDeletingId(null)
    }
  }

  const handleDownload = (file: StorageFile) => {
    // In a real implementation this would call GET /api/storage/files/:id/download to get presigned URL
    toast.info('Downloading ' + file.name)
  }

  if (loading && files.length === 0) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full rounded-lg bg-white/5" />)}
      </div>
    )
  }

  if (files.length === 0) {
    return (
      <div className="p-8 border border-dashed border-white/10 rounded-xl text-center text-white/40">
        No files uploaded yet.
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden backdrop-blur-sm">
      <Table>
        <TableHeader className="bg-white/5 border-b border-white/10 hover:bg-transparent">
          <TableRow className="border-none hover:bg-transparent">
            <TableHead className="text-white/50 w-[50%]">File Name</TableHead>
            <TableHead className="text-white/50 text-right">Size</TableHead>
            <TableHead className="text-white/50 text-right">Uploaded</TableHead>
            <TableHead className="text-right text-white/50">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {files.map((file) => (
            <TableRow key={file.key} className="border-b border-white/5 hover:bg-white/5 transition-colors">
              <TableCell className="font-medium text-white flex items-center gap-3">
                <FileIcon className="w-4 h-4 text-violet-400 shrink-0" />
                <span className="truncate">{file.name}</span>
              </TableCell>
              <TableCell className="text-right text-white/70">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </TableCell>
              <TableCell className="text-right text-white/50">
                {formatDistanceToNow(new Date(file.uploadedAt), { addSuffix: true })}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-white/40 hover:text-green-400 hover:bg-white/5 h-8 w-8"
                    onClick={() => handleDownload(file)}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-white/40 hover:text-red-400 hover:bg-white/5 h-8 w-8"
                    onClick={() => handleDelete(file.key)}
                    disabled={deletingId === file.key}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
