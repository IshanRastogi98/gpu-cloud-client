"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import { logger } from "@/lib/logger";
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
  const [balanceState, setBalanceState] = useState<{
    loaded: boolean;
    paise: number | null;
  }>({ loaded: false, paise: null });

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    axios
      .get<ApiResponse<{ creditsBalancePaise: number }>>("/api/user/balance")
      .then((res) => {
        if (!active) return;
        setBalanceState({
          loaded: true,
          paise: res.data?.success && res.data.data ? res.data.data.creditsBalancePaise : null,
        });
      })
      .catch((err) => {
        logger.error({ err }, "[LaunchModal] Failed to fetch balance");
        if (active) setBalanceState({ loaded: true, paise: null });
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const fetching = isOpen && !balanceState.loaded;
  const balancePaise = isOpen ? balanceState.paise : null;

  const SESSION_CAP_MINUTES = 240;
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
        toast.success("Container launched successfully");
        onSuccess();
      } else {
        toast.error(res.data?.message ?? "Launch failed");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[LaunchModal]");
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
      <DialogContent className="border-zinc-800 bg-[#141418] text-zinc-50">
        <DialogHeader>
          <DialogTitle>Launch {gpu?.name} Container</DialogTitle>
          <DialogDescription className="text-zinc-400">
            You will be billed{" "}
            <strong className="text-zinc-100 tabular-nums">
              ₹{((gpu?.price ?? 2500) / 100).toFixed(2)}/hr
            </strong>{" "}
            while this instance is running.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <p className="text-sm text-zinc-300">
            A secure Jupyter environment with GPU access will be provisioned.
            This typically takes under 30 seconds.
          </p>
          {maxPermissibleMinutes !== null &&
            maxPermissibleMinutes < 240 &&
            maxPermissibleMinutes >= 120 && (
              <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                <span className="font-semibold">Limited Balance:</span> Your
                current balance covers ~{maxPermissibleMinutes} minutes.
                Download important files before then.
              </div>
            )}
          {maxPermissibleMinutes !== null && maxPermissibleMinutes < 120 && (
            <div className="rounded-[10px] border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">
              <span className="font-semibold">Insufficient Balance:</span> Your
              current balance covers ~{maxPermissibleMinutes} minutes (minimum
              120 minutes required). Please top up in Billing.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={loading || fetching}
            className="text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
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
            className="bg-zinc-100 font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            {loading ? "Launching…" : "Confirm Launch"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
