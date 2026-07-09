"use client";

import { logger } from "@/lib/logger";
import { useState } from "react";
import axios, { AxiosError } from "axios";
import type { GpuSpec } from "@/types/gpu";
import type { ApiResponse } from "@/types/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function LaunchModal({
  gpu,
  isOpen,
  onClose,
  onSuccess,
}: {
  gpu: GpuSpec | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [loading, setLoading] = useState(false);

  const handleLaunch = async () => {
    if (!gpu) return;
    setLoading(true);

    try {
      const res = await axios.post<ApiResponse>("/api/containers/launch", {
        gpu: gpu.name,
      });

      if (res.data?.success) {
        toast.success(`Container launched successfully`);
        onSuccess();
      } else {
        toast.error(res.data?.message ?? "Launch failed");
      }
    } catch (err) {
      logger.error({ err: err }, "[LaunchModal]");
      if (axios.isAxiosError(err)) {
        toast.error(
          err.response?.data?.message || "An unexpected error occurred",
        );
      } else {
        toast.error("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-[#12121a] border-white/10 text-white">
        <DialogHeader>
          <DialogTitle>Launch {gpu?.name} Container</DialogTitle>
          <DialogDescription className="text-white/50">
            You will be billed{" "}
            <strong className="text-white">${gpu?.price.toFixed(2)}/hr</strong>{" "}
            for this instance while it is running.
          </DialogDescription>
        </DialogHeader>

        <div className="py-6">
          <p className="text-sm text-white/70">
            A secure Jupyter environment with full GPU access will be
            provisioned. This typically takes less than 30 seconds.
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={loading}
            className="text-white/70 hover:text-white hover:bg-white/5"
          >
            Cancel
          </Button>
          <Button
            onClick={handleLaunch}
            disabled={loading}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            {loading ? "Launching..." : "Confirm Launch"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
