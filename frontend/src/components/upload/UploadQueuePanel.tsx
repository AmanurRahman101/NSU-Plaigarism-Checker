import { AnimatePresence, motion } from "framer-motion";
import { X, Loader2 } from "lucide-react";
import { useUploadQueue } from "../../context/UploadQueueContext";
import type { UploadBatch, UploadBatchSource } from "../../context/UploadQueueContext";

interface Props {
  /** Only show batches for this source (admin = global corpus, private = my refs).
   *  Omit to show all batches. */
  source?: UploadBatchSource;
  /** Compact single-line variant for dashboards; full block otherwise. */
  compact?: boolean;
}

const THEMES: Record<
  UploadBatchSource,
  {
    border: string;
    bg: string;
    text: string;
    subText: string;
    progressTrack: string;
    progressBar: string;
    button: string;
    errorBg: string;
    errorBorder: string;
    errorText: string;
  }
> = {
  admin: {
    border: "border-purple-200 dark:border-purple-800",
    bg: "bg-purple-50 dark:bg-purple-900/20",
    text: "text-purple-800 dark:text-purple-200",
    subText: "text-purple-700 dark:text-purple-300",
    progressTrack: "bg-purple-200/60 dark:bg-purple-900/40",
    progressBar: "bg-purple-600",
    button:
      "p-1.5 hover:bg-purple-100 dark:hover:bg-purple-900/40 rounded text-purple-700 dark:text-purple-300",
    errorBg: "bg-rose-50 dark:bg-rose-900/20",
    errorBorder: "border-rose-200 dark:border-rose-800",
    errorText: "text-rose-700 dark:text-rose-300",
  },
  private: {
    border: "border-emerald-200 dark:border-emerald-800",
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    text: "text-emerald-800 dark:text-emerald-200",
    subText: "text-emerald-700 dark:text-emerald-300",
    progressTrack: "bg-emerald-200/60 dark:bg-emerald-900/40",
    progressBar: "bg-emerald-600",
    button:
      "p-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded text-emerald-700 dark:text-emerald-300",
    errorBg: "bg-rose-50 dark:bg-rose-900/20",
    errorBorder: "border-rose-200 dark:border-rose-800",
    errorText: "text-rose-700 dark:text-rose-300",
  },
};

function UploadBatchPill({ batch, compact }: { batch: UploadBatch; compact?: boolean }) {
  const { cancelBatch } = useUploadQueue();
  const theme = THEMES[batch.source];
  const isError = batch.status === "error";
  const isCancelled = batch.status === "cancelled";
  const isDone = batch.status === "completed";
  const total = batch.progress_total ?? batch.files.length ?? 1;
  const current = batch.progress_current ?? 0;
  const percent = Math.min(100, Math.round((current / Math.max(total, 1)) * 100));

  const containerTheme = isError || isCancelled
    ? `${theme.errorBg} ${theme.errorBorder} ${theme.errorText}`
    : `${theme.bg} ${theme.border} ${theme.text}`;

  const canCancel =
    batch.status === "pending" ||
    batch.status === "queued" ||
    batch.status === "uploading" ||
    batch.status === "error" ||
    batch.status === "cancelled";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className={`rounded-xl border ${containerTheme} px-4 py-3 text-sm`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {batch.status === "uploading" && (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-semibold truncate" title={batch.title}>
              {batch.title || "Upload"}
            </p>
            {!compact && (
              <p className={`text-xs mt-0.5 truncate ${theme.subText}`}>
                {batch.message}
                {batch.status !== "completed" && (
                  <>
                    {" · "}
                    {current}/{total}
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        {canCancel && (
          <button
            type="button"
            onClick={() => cancelBatch(batch.id)}
            className={theme.button}
            aria-label="Cancel upload"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {!isError && !isCancelled && !isDone && !compact && (
        <div className={`mt-2 h-1.5 rounded-full overflow-hidden ${theme.progressTrack}`}>
          <motion.div
            className={`h-full ${theme.progressBar}`}
            initial={{ width: 0 }}
            animate={{ width: `${percent}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      )}
    </motion.div>
  );
}

export default function UploadQueuePanel({ source, compact = false }: Props) {
  const { batches } = useUploadQueue();
  const visible = source ? batches.filter((b) => b.source === source) : batches;

  if (visible.length === 0) return null;

  return (
    <div className="space-y-2">
      <AnimatePresence initial={false}>
        {visible.map((b) => (
          <UploadBatchPill key={b.id} batch={b} compact={compact} />
        ))}
      </AnimatePresence>
    </div>
  );
}
