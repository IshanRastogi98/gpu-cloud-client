import { logger } from "@/lib/logger";
import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import axios, { AxiosError } from 'axios'
import type { ApiResponse } from '@/types/api'

export function DownloadButton({ jobId }: { jobId: string | number }) {
  const [loading, setLoading] = useState(false)

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setLoading(true)
    
    try {
      const res = await axios.get<ApiResponse<{ downloadUrl: string }>>(`/api/jobs/${jobId}/download`)
      
      if (res.data?.success && res.data.data) {
        // Create an invisible anchor to trigger download
        const a = document.createElement('a')
        a.href = res.data.data.downloadUrl
        a.download = '' // Let the browser determine filename from content-disposition
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
      } else {
        toast.error(res.data?.message || 'Download not available yet')
      }
    } catch (err) {
      logger.error({ err: err }, '[DownloadButton]');
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Failed to initialize download')
      } else {
        toast.error('Failed to initialize download')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      onClick={handleDownload}
      disabled={loading}
      variant="outline"
      size="sm"
      className="border-green-500/50 text-green-400 hover:bg-green-500/10 hover:text-green-300 gap-2"
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
      <span className="hidden sm:inline">Output</span>
    </Button>
  )
}
