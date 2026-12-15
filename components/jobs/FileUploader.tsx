"use client";

import { useCallback } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { UploadCloud, File as FileIcon, X } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export function FileUploader({
  file,
  onFileChange,
  disabled,
  progress,
  maxSizeMb = 64,
  allowedExts,
}: {
  file: File | null;
  onFileChange: (f: File | null) => void;
  disabled: boolean;
  progress: number;
  maxSizeMb?: number;
  allowedExts?: string[];
}) {
  const onDrop = useCallback(
    (acceptedFiles: File[], fileRejections: FileRejection[]) => {
      if (fileRejections.length > 0) {
        const firstErr = fileRejections[0].errors[0]?.message;
        alert(firstErr || `Invalid file or exceeds ${maxSizeMb}MB limit`);
        return;
      }
      if (acceptedFiles.length > 0) {
        const f = acceptedFiles[0];
        if (allowedExts && allowedExts.length > 0) {
          const ext = "." + (f.name.split(".").pop()?.toLowerCase() ?? "");
          if (!allowedExts.includes(ext)) {
            alert(
              `Invalid file type. Allowed extensions: ${allowedExts.join(", ")}`,
            );
            return;
          }
        }
        onFileChange(f);
      }
    },
    [maxSizeMb, allowedExts, onFileChange],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: maxSizeMb * 1024 * 1024,
    disabled,
  });

  if (file) {
    return (
      <div className="min-w-0 w-full overflow-hidden space-y-3 rounded-[12px] border border-zinc-800 bg-[#0d0d10] p-4">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
            <div className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-200">
              <FileIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <div className="truncate text-sm font-medium text-zinc-100">
                {file.name}
              </div>
              <div className="text-xs tabular-nums text-zinc-500">
                {(file.size / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={() => onFileChange(null)}
              className="rounded-md p-1 text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
              aria-label="Remove file"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {progress > 0 && (
          <div className="space-y-1">
            <Progress value={progress} className="h-1.5 bg-zinc-800" />
            <div className="text-right text-xs tabular-nums text-zinc-400">
              {Math.round(progress)}%
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={`cursor-pointer rounded-[12px] border-2 border-dashed p-6 text-center transition-colors ${
        isDragActive
          ? "border-zinc-400 bg-zinc-900/70"
          : "border-zinc-800 bg-[#0d0d10] hover:border-zinc-600"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <input {...getInputProps()} />
      <UploadCloud className="mx-auto mb-2.5 h-8 w-8 text-zinc-500" />
      <p className="text-sm font-medium text-zinc-200">
        {isDragActive
          ? "Drop file here"
          : "Drag and drop a file, or click to select"}
      </p>
      <p className="mt-1 text-xs text-zinc-500">
        {allowedExts && allowedExts.length > 0
          ? `Allowed: ${allowedExts.join(", ")} · `
          : ""}
        Max {maxSizeMb}MB
      </p>
    </div>
  );
}
