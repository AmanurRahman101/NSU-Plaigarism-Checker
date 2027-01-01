import { useCallback, useState, useRef, type DragEvent, type HTMLAttributes } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { Upload, File, X, CheckCircle2, AlertCircle, FolderUp } from "lucide-react";

export type QueuedUploadItem = { file: File; logicalPath: string };

type LegacyProps = {
  onFile: (file: File) => void;
  onBatch?: never;
  accept?: string;
  label?: string;
  multiple?: boolean;
  showRecentFiles?: boolean;
  enableFolderUpload?: never;
};

type BatchProps = {
  onFile?: never;
  onBatch: (items: QueuedUploadItem[]) => void;
  accept?: string;
  label?: string;
  multiple?: boolean;
  showRecentFiles?: boolean;
  /** Show "Add folder" for PDFs under a directory (webkitdirectory). */
  enableFolderUpload?: boolean;
};

type Props = LegacyProps | BatchProps;

function logicalPathFromFile(file: File): string {
  const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
  if (rel && rel.length > 0) {
    return rel.replace(/\\/g, "/");
  }
  return file.name;
}

function isLikelyPdf(file: File): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mime = file.type.toLowerCase();
  return ext === "pdf" || mime === "application/pdf" || mime === "application/x-pdf";
}

export default function UploadZone(props: Props) {
  const isBatch = "onBatch" in props && props.onBatch != null;
  const onBatch = isBatch ? props.onBatch : null;
  const onFileLegacy = !isBatch ? props.onFile : null;

  const accept = props.accept ?? ".pdf";
  const label = props.label ?? "Drop your PDFs here, or click to browse";
  const multiple = props.multiple ?? false;
  const showRecentFiles = props.showRecentFiles ?? true;
  const enableFolderUpload = isBatch ? (props.enableFolderUpload ?? true) : false;

  const [dragActive, setDragActive] = useState(false);
  const [recentFiles, setRecentFiles] = useState<{ name: string; size: number; status: "success" | "error" }[]>([]);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

  const validateAndBuildItems = useCallback(
    (fileList: FileList | null): QueuedUploadItem[] => {
      if (!fileList) return [];
      const items: QueuedUploadItem[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const f = fileList[i];
        if (!f) continue;
        if (!isLikelyPdf(f)) {
          toast.error(`"${f.name}" is not a PDF file`, { icon: "🚫" });
          continue;
        }
        if (f.size > MAX_SIZE_BYTES) {
          toast.error(
            `"${f.name}" exceeds the 20 MB limit (${(f.size / 1024 / 1024).toFixed(1)} MB)`,
            { icon: "📦" },
          );
          continue;
        }
        items.push({ file: f, logicalPath: logicalPathFromFile(f) });
      }
      return items;
    },
    [],
  );

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return;

      if (isBatch && onBatch) {
        const items = validateAndBuildItems(fileList);
        if (items.length === 0) return;
        onBatch(items);
        if (showRecentFiles) {
          setRecentFiles((prev) =>
            [
              ...items.map((it) => ({
                name: it.logicalPath,
                size: it.file.size,
                status: "success" as const,
              })),
              ...prev,
            ].slice(0, 5),
          );
        }
        return;
      }

      const count = multiple ? fileList.length : 1;
      const newFiles: { name: string; size: number; status: "success" | "error" }[] = [];
      for (let i = 0; i < count; i++) {
        const f = fileList[i];
        if (!f) continue;
        if (!isLikelyPdf(f)) {
          toast.error(`"${f.name}" is not a PDF file`, { icon: "🚫" });
          newFiles.push({ name: f.name, size: f.size, status: "error" });
          continue;
        }
        if (f.size > MAX_SIZE_BYTES) {
          toast.error(
            `"${f.name}" exceeds the 20 MB limit (${(f.size / 1024 / 1024).toFixed(1)} MB)`,
            { icon: "📦" },
          );
          newFiles.push({ name: f.name, size: f.size, status: "error" });
          continue;
        }
        onFileLegacy?.(f);
        newFiles.push({ name: f.name, size: f.size, status: "success" });
      }
      if (newFiles.length > 0) {
        setRecentFiles((prev) => [...newFiles, ...prev].slice(0, 5));
      }
    },
    [isBatch, onBatch, multiple, onFileLegacy, showRecentFiles, validateAndBuildItems],
  );

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  const removeRecentFile = (index: number) => {
    setRecentFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-4">
      <motion.label
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className="relative flex flex-col items-center justify-center w-full min-h-[180px] rounded-2xl border-2 border-dashed cursor-pointer overflow-hidden group"
        animate={{
          borderColor: dragActive ? "rgba(59, 130, 246, 0.8)" : "rgba(148, 163, 184, 0.3)",
          backgroundColor: dragActive ? "rgba(59, 130, 246, 0.05)" : "rgba(255, 255, 255, 0)",
          scale: dragActive ? 1.02 : 1,
        }}
        transition={{ duration: 0.2 }}
        whileHover={{ borderColor: "rgba(59, 130, 246, 0.5)" }}
      >
        <motion.div
          className="absolute inset-0 rounded-2xl"
          animate={{
            background: dragActive
              ? "linear-gradient(90deg, rgba(59,130,246,0.1) 0%, rgba(59,130,246,0.2) 50%, rgba(59,130,246,0.1) 100%)"
              : "linear-gradient(90deg, rgba(148,163,184,0.05) 0%, rgba(148,163,184,0.1) 50%, rgba(148,163,184,0.05) 100%)",
          }}
          style={{ backgroundSize: "200% 100%" }}
          transition={{ duration: 0.3 }}
        />

        <div className="relative z-10 flex flex-col items-center p-8">
          <motion.div
            className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center mb-4"
            animate={{
              y: dragActive ? -5 : 0,
              scale: dragActive ? 1.1 : 1,
            }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            <Upload
              className={`w-8 h-8 transition-colors duration-200 ${
                dragActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-zinc-500"
              }`}
            />
          </motion.div>

          <motion.p
            className="text-slate-600 dark:text-zinc-300 font-medium text-center mb-1"
            animate={{ y: dragActive ? -2 : 0 }}
          >
            {dragActive ? "Drop files here" : label}
          </motion.p>

          <p className="text-sm text-slate-400 dark:text-zinc-500 text-center">
            PDF files only · max 20 MB
            {enableFolderUpload ? " · folders keep structure" : ""}
          </p>

          <div className="flex items-center gap-2 mt-4">
            <motion.div
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-xs font-medium text-slate-600 dark:text-zinc-400"
              whileHover={{ scale: 1.05, backgroundColor: "rgba(59, 130, 246, 0.1)" }}
            >
              PDF
            </motion.div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 relative z-20">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-sm font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
            >
              <File className="w-4 h-4" />
              Add file
            </button>
            {enableFolderUpload && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  folderInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-zinc-800 text-sm font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-zinc-700 transition-colors"
              >
                <FolderUp className="w-4 h-4" />
                Add folder
              </button>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple || isBatch}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {enableFolderUpload && (
          <input
            ref={folderInputRef}
            type="file"
            multiple
            accept=".pdf,application/pdf,application/x-pdf"
            className="hidden"
            {...({ webkitdirectory: "", directory: "" } as HTMLAttributes<HTMLInputElement>)}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
        )}
      </motion.label>

      <AnimatePresence mode="popLayout">
        {showRecentFiles && recentFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-2"
          >
            <p className="text-sm font-medium text-slate-600 dark:text-zinc-400 mb-2">Recently added</p>
            {recentFiles.map((file, index) => (
              <motion.div
                key={`${file.name}-${index}`}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: index * 0.05 }}
                className={`flex items-center gap-3 p-3 rounded-xl border group transition-colors ${
                  file.status === "error"
                    ? "bg-rose-50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-800/40"
                    : "bg-slate-50 dark:bg-zinc-800/50 border-slate-200 dark:border-white/10"
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                  <File className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-zinc-200 truncate">{file.name}</p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">{formatFileSize(file.size)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {file.status === "error" ? (
                    <motion.div
                      animate={{ x: [0, -5, 5, -4, 4, 0] }}
                      transition={{ duration: 0.4 }}
                    >
                      <AlertCircle className="w-5 h-5 text-rose-500" />
                    </motion.div>
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  )}
                  <motion.button
                    type="button"
                    onClick={() => removeRecentFile(index)}
                    className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <X className="w-4 h-4 text-red-500" />
                  </motion.button>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
