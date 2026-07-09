"use client";

import { logger } from "@/lib/logger";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Play, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import axios, { AxiosError } from "axios";
import type { ApiResponse } from "@/types/api";
import type { ContainerStatus } from "@/types/container";

export function ContainerActions({
  containerId,
  status,
  onComplete,
}: {
  containerId: string | null;
  status: ContainerStatus;
  onComplete: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"stop" | "delete" | null>(
    null,
  );

  const handleAction = async (action: "start" | "stop" | "delete") => {
    setConfirmAction(null);
    setLoading(true);

    try {
      if (!containerId) throw new Error("No container ID available");

      let res;
      if (action === "start") {
        res = await axios.post<ApiResponse>(
          `/api/containers/${containerId}/${action}`,
        );
      } else {
        res = await axios.post<ApiResponse>(
          `/api/containers/${containerId}/stop`,
        ); // We only use /stop now, not delete directly in UI
      }

      if (res.data?.success) {
        toast.success(`Container ${action}ed successfully`);
        onComplete();
      } else {
        toast.error(res.data?.message ?? `Failed to ${action} container`);
      }
    } catch (err) {
      logger.error({ err: err }, "[ContainerActions]");
      if (axios.isAxiosError(err)) {
        toast.error(
          err.response?.data?.message || `Failed to ${action} container`,
        );
      } else {
        toast.error(`Failed to ${action} container`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        {status === "stopped" ? (
          <Button
            variant="outline"
            size="icon"
            onClick={() => handleAction("start")}
            disabled={loading}
            className="border-green-500/50 text-green-400 hover:bg-green-500/10 hover:text-green-300"
            title="Start Instance"
          >
            <Play className="w-4 h-4" />
          </Button>
        ) : (
          <Button
            variant="outline"
            size="icon"
            onClick={() => setConfirmAction("stop")}
            disabled={loading}
            className="border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10 hover:text-yellow-300"
            title="Stop Instance"
          >
            <Square className="w-4 h-4 fill-current" />
          </Button>
        )}

        {/* <Button 
          variant="outline" 
          size="icon" 
          onClick={() => setConfirmAction('delete')}
          disabled={loading}
          className="border-red-500/50 text-red-400 hover:bg-red-500/10 hover:text-red-300"
          title="Delete Instance"
        >
          <Trash2 className="w-4 h-4" />
        </Button> */}
      </div>

      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(o) => !o && setConfirmAction(null)}
      >
        <AlertDialogContent className="bg-[#12121a] border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "stop" ? "Stop Instance?" : "Delete Instance?"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/60">
              {confirmAction === "stop"
                ? "Stopping the instance will permanently destroy all un-downloaded data and finalize your bill. This cannot be undone."
                : "Deleting the instance will permanently destroy all data and finalize your bill. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-transparent border-white/10 text-white hover:bg-white/5 hover:text-white">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleAction(confirmAction!)}
              className={
                confirmAction === "stop"
                  ? "bg-yellow-600 hover:bg-yellow-500 text-white"
                  : "bg-red-600 hover:bg-red-500 text-white"
              }
            >
              {confirmAction === "stop" ? "Stop" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
