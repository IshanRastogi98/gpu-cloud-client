"use client";

import { useState } from "react";
import axios, { type AxiosError } from "axios";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { FileIcon, Trash2, Download } from "lucide-react";
import { logger } from "@/lib/logger";
import type { StorageFile } from "@/types/storage";
import type { ApiResponse } from "@/types/api";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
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

type StorageFileWithBucket = StorageFile & { bucketName?: string };

export function FileTable({
  files,
  loading,
  onFileDeleted,
}: {
  files: StorageFileWithBucket[];
  loading: boolean;
  onFileDeleted: () => void;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] =
    useState<StorageFileWithBucket | null>(null);

  const handleDelete = async (key: string) => {
    setPendingDelete(null);
    setDeletingId(key);
    try {
      const encodedKey = key.split("/").map(encodeURIComponent).join("/");
      const res = await axios.delete<ApiResponse>(
        `/api/storage/files/${encodedKey}`,
      );
      if (res.data?.success) {
        toast.success("File deleted successfully");
        onFileDeleted();
      } else {
        toast.error(res.data?.message || "Failed to delete file");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[FileTable.handleDelete]");
      if (axios.isAxiosError(err)) {
        const axiosError = err as AxiosError<ApiResponse>;
        toast.error(
          axiosError.response?.data?.message || "Failed to delete file",
        );
      } else {
        toast.error("Failed to delete file");
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = async (file: StorageFile) => {
    try {
      const encodedKey = file.key.split("/").map(encodeURIComponent).join("/");
      const res = await axios.get<ApiResponse<{ downloadUrl: string }>>(
        `/api/storage/files/download/${encodedKey}`,
      );
      if (res.data?.success && res.data.data?.downloadUrl) {
        window.open(res.data.data.downloadUrl, "_blank");
      } else {
        toast.error(res.data?.message || "Failed to get download URL");
      }
    } catch (err: unknown) {
      logger.error({ err }, "[FileTable.handleDownload]");
      if (axios.isAxiosError(err)) {
        const axiosError = err as AxiosError<ApiResponse>;
        toast.error(axiosError.response?.data?.message || "Download failed");
      } else {
        toast.error("Download failed");
      }
    }
  };

  if (loading && files.length === 0) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-[10px] bg-zinc-900" />
        ))}
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div className="rounded-[12px] border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
        No files found in this view.
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto rounded-[12px] border border-zinc-800 bg-[#0d0d10]">
        <Table>
          <TableHeader className="border-b border-zinc-800 bg-zinc-900/50">
            <TableRow className="border-none hover:bg-transparent">
              <TableHead className="text-xs text-zinc-400">Name</TableHead>
              <TableHead className="text-xs text-zinc-400">Drive</TableHead>
              <TableHead className="text-xs text-zinc-400">Modified</TableHead>
              <TableHead className="text-xs text-zinc-400">Size</TableHead>
              <TableHead className="text-right text-xs text-zinc-400">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {files.map((file) => (
              <TableRow
                key={file.key}
                className="border-b border-zinc-800/80 hover:bg-zinc-900/40"
              >
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <FileIcon className="h-4 w-4 shrink-0 text-zinc-500" />
                    <span className="truncate max-w-[260px] text-sm font-medium text-zinc-100">
                      {file.name}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400">
                    {file.bucketName || "Storage"}
                  </span>
                </TableCell>
                <TableCell className="text-xs text-zinc-400">
                  {formatDistanceToNow(new Date(file.uploadedAt), {
                    addSuffix: true,
                  })}
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums text-zinc-300">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                      onClick={() => handleDownload(file)}
                      aria-label={`Download ${file.name}`}
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-zinc-400 hover:bg-zinc-900 hover:text-red-400"
                      disabled={deletingId === file.key}
                      onClick={() => setPendingDelete(file)}
                      aria-label={`Delete ${file.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(o) => !o && setPendingDelete(null)}
      >
        <AlertDialogContent className="border-zinc-800 bg-[#141418] text-zinc-50">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{pendingDelete?.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              This permanently removes the file from your workspace storage.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-zinc-800 bg-transparent text-zinc-300 hover:bg-zinc-900">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => pendingDelete && handleDelete(pendingDelete.key)}
              className="bg-red-600 text-white hover:bg-red-500"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
