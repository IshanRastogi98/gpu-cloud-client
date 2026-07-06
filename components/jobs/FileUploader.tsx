"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, File as FileIcon, X } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

export function FileUploader({
  file,
  onFileChange,
  disabled,
  progress,
  maxSizeMb,
  allowedExts,
}: {
  file: File | null;
  onFileChange: (f: File | null) => void;
  disabled: boolean;
  progress: number;
  maxSizeMb: number;
  allowedExts?: string[];
}) {
  const onDrop = useCallback(
    (acceptedFiles: File[], fileRejections: any[]) => {
      if (fileRejections.length > 0) {
        toast.error(`Invalid file type. Allowed: ${allowedExts?.join(", ")}`);
        return;
      }

      const selected = acceptedFiles[0];
      if (!selected) return;

      if (selected.size > maxSizeMb * 1024 * 1024) {
        toast.error(`File is too large. Max size is ${maxSizeMb}MB.`);
        return;
      }

      onFileChange(selected);
    },
    [onFileChange, maxSizeMb, allowedExts],
  );

  const accept = allowedExts
    ? allowedExts.reduce(
        (acc, ext) => ({ ...acc, [ext]: [] }),
        {} as Record<string, string[]>,
      )
    : undefined;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: disabled || file !== null,
    maxFiles: 1,
    accept,
  });

  if (file) {
    return (
      <div className="relative p-4 rounded-xl border border-white/10 bg-white/5 flex items-center justify-between">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="p-2 bg-violet-500/20 rounded-lg text-violet-400">
            <FileIcon className="w-6 h-6" />
          </div>
          <div className="truncate">
            <p className="text-sm font-medium text-white truncate">
              {file.name}
            </p>
            <p className="text-xs text-white/50">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
        </div>
        {!disabled && (
          <button
            onClick={() => onFileChange(null)}
            className="p-1.5 text-white/50 hover:text-red-400 hover:bg-white/5 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {disabled && progress > 0 && (
          <div className="absolute bottom-0 left-0 right-0 px-4 pb-2">
            <Progress value={progress} className="h-1 bg-white/10" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={`
        border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors
        ${isDragActive ? "border-violet-500 bg-violet-500/10" : "border-white/20 bg-white/5 hover:bg-white/10"}
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `}
    >
      <input {...getInputProps()} />
      <UploadCloud
        className={`w-10 h-10 mx-auto mb-4 ${isDragActive ? "text-violet-400" : "text-white/40"}`}
      />
      <p className="text-sm text-white/70 font-medium">
        {isDragActive
          ? "Drop file here"
          : "Drag & drop a file, or click to browse"}
      </p>
      <p className="text-xs text-white/40 mt-1">
        Supports {allowedExts ? allowedExts.join(", ") : "any format"} up to{" "}
        {maxSizeMb}MB
      </p>
    </div>
  );
}
