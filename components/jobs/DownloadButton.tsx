"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { logger } from "@/lib/logger";
import type { ApiResponse } from "@/types/api";
import { Button } from "@/components/ui/button";

export function DownloadButton({ jobId }: { jobId: number }) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoading(true);
    try {
      const res = await axios.get<ApiResponse<{ downloadUrl: string }>>(
        `/api/jobs/${jobId}/download`,
      );
      if (res.data?.success && res.data.data?.downloadUrl) {
        window.open(res.data.data.downloadUrl, "_blank");
      } else {
        toast.error(res.data?.message || "Download URL unavailable");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[DownloadButton]");
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || "Failed to download result");
      } else {
        toast.error("Failed to download result");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      className="h-7 gap-1.5 rounded-[8px] border-[#65e6a4]/35 bg-[#65e6a4]/10 px-2.5 text-xs text-[#65e6a4] hover:bg-[#65e6a4]/20"
      onClick={handleDownload}
      disabled={loading}
    >
      <Download className="h-3.5 w-3.5" />
      {loading ? "Loading…" : "Download"}
    </Button>
  );
}
