"use client";

import { useState } from "react";
import type { Container } from "@/types/container";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Box,
  Clock,
  DollarSign,
  ExternalLink,
  Calendar,
  Key,
  Copy,
  Check,
} from "lucide-react";
import { ContainerActions } from "./ContainerActions";
import { Button } from "@/components/ui/button";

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
      timeZoneName: "short",
    });
  };

  return (
    <Card className="bg-white/5 border-white/10 backdrop-blur-sm overflow-hidden hover:border-white/20 transition-colors">
      <CardContent className="p-6">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <Box className="w-5 h-5 text-violet-400" />
            <span className="font-bold text-white text-lg">
              {container.containerName}
            </span>
            <Badge
              variant="outline"
              className={
                isRunning
                  ? "border-green-500/50 text-green-400 bg-green-500/10"
                  : isBooting
                    ? "border-blue-500/50 text-blue-400 bg-blue-500/10"
                    : "border-yellow-500/50 text-yellow-400 bg-yellow-500/10"
              }
            >
              {container.status}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            {isRunning && container.tunnelUrl && (
              <Button
                variant="outline"
                className="border-violet-500/50 text-violet-300 hover:bg-violet-500/10 hover:text-violet-200"
                onClick={() => {
                  const url = new URL(container.tunnelUrl!);
                  if (container.jupyterToken) {
                    url.searchParams.append("token", container.jupyterToken);
                  }
                  window.open(url.toString(), "_blank");
                }}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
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

        {/* Detailed Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-6">
          <div className="space-y-1">
            <div className="text-white/50 text-xs uppercase tracking-wider font-semibold">
              Hardware
            </div>
            <div className="text-white font-medium">{container.gpu}</div>
          </div>
          <div className="space-y-1">
            <div className="text-white/50 text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Usage
            </div>
            <div className="text-white font-medium">
              {container.hoursUsed.toFixed(2)} hrs
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-white/50 text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5" /> Cost
            </div>
            <div className="text-white font-medium">
              Rs. {(container.cost / 100).toFixed(2)}
            </div>
          </div>
          <div className="space-y-1">
            <div className="text-white/50 text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Started At
            </div>
            <div className="text-white font-medium">
              {formatDate(container.startedAt)}
            </div>
          </div>
        </div>

        {/* Token Section */}
        {container.jupyterToken && (isRunning || isBooting) && (
          <div className="mt-4 pt-4 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-white/60">
              <Key className="w-4 h-4" />
              <span>Jupyter Access Token</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="bg-black/40 px-3 py-1.5 rounded border border-white/5 text-violet-300 font-mono text-xs select-all">
                {container.jupyterToken}
              </code>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 hover:bg-white/10 hover:text-white"
                onClick={handleCopy}
              >
                {copied ? (
                  <Check className="w-4 h-4 text-green-400" />
                ) : (
                  <Copy className="w-4 h-4 text-white/60" />
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
      {isRunning && (
        <div className="bg-yellow-500/10 border-t border-yellow-500/20 p-3 text-sm text-yellow-200 text-center font-medium">
          ⚠️ Ephemeral Storage Only. Max 2GB. You MUST download your files
          before stopping the instance, or they will be permanently lost.
        </div>
      )}
    </Card>
  );
}
