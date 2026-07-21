"use client";

import { logger } from "@/lib/logger";
import { useState, useEffect } from "react";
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
  const [fetching, setFetching] = useState(true);
  const [balancePaise, setBalancePaise] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFetching(true);
      axios
        .get<ApiResponse<{ creditsBalancePaise: number }>>("/api/user/balance")
        .then((res) => {
          if (res.data?.success && res.data.data) {
            setBalancePaise(res.data.data.creditsBalancePaise);
          }
        })
        .catch((err) =>
          logger.error({ err }, "[LaunchModal] Failed to fetch balance"),
        );
    } else {
      setBalancePaise(null);
    }
    setFetching(false);
  }, [isOpen]);

  const SESSION_CAP_MINUTES = 240;
  // gpu.price is in paise only
  const HOURLY_RATE_PAISE = gpu ? gpu.price : 2500;
  const balanceMinutes =
    balancePaise !== null
      ? Math.floor((balancePaise / HOURLY_RATE_PAISE) * 60)
      : null;
  const maxPermissibleMinutes =
    balanceMinutes !== null
      ? Math.min(SESSION_CAP_MINUTES, balanceMinutes)
      : null;

  const handleLaunch = async () => {
    if (
      !gpu ||
      loading ||
      fetching ||
      (maxPermissibleMinutes !== null && maxPermissibleMinutes < 120)
    )
      return;
    setLoading(true);

    try {
      const res = await axios.post<ApiResponse>("/api/containers/launch", {
        gpuName: gpu.name,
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
            <strong className="text-white">
              Rs. {((gpu?.price ?? 2500) / 100).toFixed(2)}/hr
            </strong>{" "}
            for this instance while it is running.
          </DialogDescription>
        </DialogHeader>

        <div className="py-6 space-y-4">
          <p className="text-sm text-white/70">
            A secure Jupyter environment with full GPU access will be
            provisioned. This typically takes less than 30 seconds.
          </p>
          {maxPermissibleMinutes !== null &&
            maxPermissibleMinutes < 240 &&
            maxPermissibleMinutes > 120 && (
              <div className="bg-yellow-500/10 border-l-4 rounded-xs border-yellow-500 p-3 text-sm text-yellow-200">
                <span className="font-bold">⚠️ Limited Balance:</span> Your
                current balance only covers ~{maxPermissibleMinutes} minutes.
                Download any important files before then — this session will
                stop automatically once your balance runs out.
              </div>
            )}
          {maxPermissibleMinutes !== null && maxPermissibleMinutes < 120 && (
            <div className="bg-red-500/10 border-l-4 rounded-xs border-red-500 p-3 text-sm text-red-200">
              <span className="font-bold">⚠️ Very Limited Balance:</span> Your
              current balance only covers ~{maxPermissibleMinutes} minutes.
              Please top up your balance before launching.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={loading || fetching}
            className="text-white/70 hover:text-white hover:bg-white/5"
          >
            Cancel
          </Button>
          <Button
            onClick={handleLaunch}
            disabled={
              fetching ||
              loading ||
              (maxPermissibleMinutes !== null && maxPermissibleMinutes < 120)
            }
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            {loading ? "Launching..." : "Confirm Launch"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
