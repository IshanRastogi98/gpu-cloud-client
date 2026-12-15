"use client";

import { useState } from "react";
import type { Container } from "@/types/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Box, ExternalLink, Key, Copy, Check } from "lucide-react";
import { ContainerActions } from "./ContainerActions";

export function ContainerCard({
  container,
  onActionComplete,
}: {
  container: Container | null;
  onActionComplete: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (!container) return null;

  const isRunning = container.status === "running";
  const isBooting = container.status === "booting";

  const handleCopy = () => {
    if (container.jupyterToken) {
      navigator.clipboard.writeText(container.jupyterToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return "—";
    return new Date(isoString).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="overflow-hidden rounded-[14px] border border-zinc-800 bg-[#0d0d10]">
      <div className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Box className="h-4 w-4 text-zinc-400" />
            <span className="font-semibold text-sm text-zinc-100">
              {container.containerName}
            </span>
            <Badge
              variant="outline"
              className={
                isRunning
                  ? "border-[#65e6a4]/30 bg-[#65e6a4]/10 text-[#65e6a4]"
                  : isBooting
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                    : "border-zinc-700 bg-zinc-900 text-zinc-400"
              }
            >
              {container.status}
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {isRunning && container.tunnelUrl && (
              <Button
                variant="outline"
                size="sm"
                className="h-8 rounded-[9px] border-zinc-700 bg-zinc-900 px-3 text-xs text-zinc-100 hover:bg-zinc-800"
                onClick={() => {
                  const url = new URL(container.tunnelUrl!);
                  if (container.jupyterToken) {
                    url.searchParams.append("token", container.jupyterToken);
                  }
                  window.open(url.toString(), "_blank");
                }}
              >
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open Jupyter
              </Button>
            )}

            <ContainerActions
              containerId={container.containerId}
              status={container.status}
              onComplete={onActionComplete}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div>
            <div className="text-[11px] text-zinc-500">Hardware</div>
            <div className="mt-0.5 font-medium text-zinc-200">
              {container.gpu}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Usage</div>
            <div className="mt-0.5 font-medium tabular-nums text-zinc-200">
              {container.hoursUsed.toFixed(2)} hrs
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Cost</div>
            <div className="mt-0.5 font-medium tabular-nums text-zinc-200">
              ₹{(container.cost / 100).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-zinc-500">Started</div>
            <div className="mt-0.5 font-medium text-zinc-200">
              {formatDate(container.startedAt)}
            </div>
          </div>
        </div>

        {container.jupyterToken && (isRunning || isBooting) && (
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Key className="h-3.5 w-3.5" />
              <span>Jupyter Token</span>
            </div>
            <div className="flex items-center gap-1.5">
              <code className="rounded border border-zinc-800 bg-zinc-950 px-2.5 py-1 font-mono text-[11px] text-zinc-300 select-all">
                {container.jupyterToken}
              </code>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                onClick={handleCopy}
                aria-label="Copy Jupyter token"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#65e6a4]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>
        )}
      </div>

      {isRunning && (
        <div className="border-t border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          Ephemeral storage only (max 2GB). Download your files before stopping
          the instance.
        </div>
      )}
    </div>
  );
}
