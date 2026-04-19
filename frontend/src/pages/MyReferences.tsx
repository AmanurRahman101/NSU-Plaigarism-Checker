import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { Check, FolderOpen, Trash2, X, Upload, Database, FileText } from "lucide-react";
import api from "../api/client";
import UploadZone from "../components/upload/UploadZone";
import type { QueuedUploadItem } from "../components/upload/UploadZone";
import UploadQueuePanel from "../components/upload/UploadQueuePanel";
import ReferenceDatasetBrowser from "../components/references/ReferenceDatasetBrowser";
import { normalizeRefPath } from "../utils/refFileTree";
import { formatFileSize } from "../utils/formatFileSize";
import ConfirmModal from "../components/ui/ConfirmModal";
import { useUploadQueue } from "../context/UploadQueueContext";
import { useReferences } from "../context/ReferencesContext";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
    },
  },
};

export default function MyReferences() {
  const { myRefs: refs, myRefsLoading: refsLoading, refreshMyRefs } = useReferences();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());

  const { batches, addBatch } = useUploadQueue();
  const privateBatches = batches.filter((b) => b.source === "private");
  const [stagedFiles, setStagedFiles] = useState<QueuedUploadItem[]>([]);

  useEffect(() => {
    const available = new Set(refs.map(r => normalizeRefPath(r.filename)));
    setSelectedRefs(prev => {
      const next = new Set(prev);
      let changed = false;
      for (const name of next) {
        if (!available.has(name)) { next.delete(name); changed = true; }
      }
      return changed ? next : prev;
    });
  }, [refs]);

  /* ── Add files (with duplicate guard) ──────────────────────── */
  const existingPaths = Array.from(new Set(refs.map((r) => normalizeRefPath(r.filename))));

  const handleBatchAdd = (items: QueuedUploadItem[]) => {
    const next: QueuedUploadItem[] = [];
    const seen = new Set<string>(stagedFiles.map((f) => normalizeRefPath(f.logicalPath)));

    for (const it of items) {
      const key = normalizeRefPath(it.logicalPath);
      if (seen.has(key)) continue;

      if (existingPaths.includes(key)) {
        toast(`File "${key}" exists and will be replaced.`, { icon: "🔄" });
      }

      seen.add(key);
      next.push({ ...it, logicalPath: key });
    }
    if (next.length) setStagedFiles((prev) => [...prev, ...next]);
  };

  const handleUploadStaged = () => {
    if (stagedFiles.length === 0) return;
    addBatch("private", stagedFiles);
    setStagedFiles([]);
  };

  const removeStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  /* ── Delete a reference ────────────────────────────────────── */
  const handleDelete = async (filename: string) => {
    setConfirmTarget(null);
    setDeleting(filename);
    try {
      await api.delete("/references/delete", { data: { filename } });
      toast.success(`Deleted "${filename}".`);
      refreshMyRefs();
    } catch {
      toast.error(`Failed to delete "${filename}".`);
    } finally {
      setDeleting(null);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedRefs.size === 0) return;
    setConfirmBulkDelete(false);
    setDeletingBulk(true);
    let success = 0;
    let failed = 0;
    const array = Array.from(selectedRefs);
    for (const filename of array) {
      try {
        await api.delete("/references/delete", { data: { filename } });
        success++;
      } catch {
        failed++;
      }
    }
    if (success) toast.success(`Deleted ${success} reference${success > 1 ? "s" : ""}.`);
    if (failed) toast.error(`Failed to delete ${failed} reference${failed > 1 ? "s" : ""}.`);
    
    refreshMyRefs();
    setDeletingBulk(false);
  };

  const toggleSelectAll = () => {
    if (selectedRefs.size === refs.length && refs.length > 0) {
      setSelectedRefs(new Set());
    } else {
      setSelectedRefs(new Set(refs.map((r) => normalizeRefPath(r.filename))));
    }
  };

  const toggleSelect = (filename: string) => {
    const path = normalizeRefPath(filename);
    const next = new Set(selectedRefs);
    if (next.has(path)) {
      next.delete(path);
    } else {
      next.add(path);
    }
    setSelectedRefs(next);
  };

  const toggleSelectFolder = (_folderPath: string, descendantPaths: string[]) => {
    if (descendantPaths.length === 0) return;
    setSelectedRefs((prev) => {
      const next = new Set(prev);
      const norm = descendantPaths.map((p) => normalizeRefPath(p));
      const allOn = norm.every((p) => next.has(p));
      if (allOn) norm.forEach((p) => next.delete(p));
      else norm.forEach((p) => next.add(p));
      return next;
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Header */}
        <motion.div variants={itemVariants}>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
              <FolderOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-zinc-100">
              My References
            </h1>
          </div>
          <p className="text-slate-500 dark:text-zinc-400 max-w-2xl">
            Upload your own reference PDFs to build a private dataset. These are
            only visible to you and can be used during plagiarism checks by toggling
            "My Private Dataset".
          </p>
        </motion.div>

        {/* Stats */}
        <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-2 gap-4">
          <div className="glass rounded-2xl p-4">
            <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100">{refs.length}</p>
            <p className="text-sm text-slate-500 dark:text-zinc-400">Total Files</p>
          </div>
          <div className="glass rounded-2xl p-4">
            <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100">
              {refs.reduce((sum, r) => sum + r.chunks, 0)}
            </p>
            <p className="text-sm text-slate-500 dark:text-zinc-400">Total Chunks</p>
          </div>
        </motion.div>

        {/* Upload Section */}
        <motion.div variants={itemVariants} className="glass rounded-2xl p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-4 flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-600" />
            Upload References
          </h2>
          <UploadZone
            onBatch={handleBatchAdd}
            label="Drop PDFs or a folder of PDFs here, or browse below"
            multiple
            showRecentFiles={false}
            enableFolderUpload
          />

          {/* Active / queued upload pills (green) */}
          {privateBatches.length > 0 && (
            <div className="mt-4">
              <UploadQueuePanel source="private" />
            </div>
          )}

          {/* Staged file list — user reviews before uploading */}
          <AnimatePresence>
            {stagedFiles.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 space-y-2"
              >
                <p className="text-sm font-medium text-slate-600 dark:text-zinc-400 mb-2">
                  Files to upload ({stagedFiles.length})
                </p>
                {stagedFiles.map((item, index) => (
                  <motion.div
                    key={`${item.logicalPath}-${index}`}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-5 h-5 text-slate-400 shrink-0" />
                      <span className="text-sm text-slate-700 dark:text-zinc-300 truncate" title={item.logicalPath}>
                        {item.logicalPath}
                      </span>
                      <span className="text-xs text-slate-400 shrink-0">
                        ({formatFileSize(item.file.size)})
                      </span>
                    </div>
                    <button
                      onClick={() => removeStagedFile(index)}
                      className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))}
                <motion.button
                  onClick={handleUploadStaged}
                  className="mt-4 w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-2 transition-colors"
                  whileTap={{ scale: 0.98 }}
                >
                  <Upload className="w-5 h-5" />
                  Upload {stagedFiles.length} file{stagedFiles.length !== 1 ? "s" : ""}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Existing References */}
        <motion.div variants={itemVariants} className="glass rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
                  <Database className="w-5 h-5 text-emerald-600" />
                  My Private Dataset
                </h2>
                <span className="text-sm text-slate-500 dark:text-zinc-400">
                  {refs.length} file{refs.length !== 1 ? "s" : ""} · {refs.reduce((sum, r) => sum + r.chunks, 0)} chunks
                </span>
              </div>
              {refs.length > 0 && (
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className={`selection-chip selection-chip--emerald ${selectedRefs.size === refs.length && refs.length > 0 ? "is-active" : ""}`}
                  >
                    <span className="selection-indicator" aria-hidden="true">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="text-sm font-medium">Select All</span>
                  </button>
                  {selectedRefs.size > 0 && (
                    <button
                      onClick={() => setConfirmBulkDelete(true)}
                      disabled={deletingBulk}
                      className="inline-flex items-center gap-2 rounded-full border border-red-200/70 bg-red-500 px-3.5 py-2 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(239,68,68,0.22)] transition-all hover:-translate-y-0.5 hover:bg-red-600 disabled:opacity-50 dark:border-red-400/15 dark:bg-red-600 dark:hover:bg-red-500"
                    >
                      {deletingBulk ? (
                         <motion.div
                           className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                           animate={{ rotate: 360 }}
                           transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                         />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                      Delete ({selectedRefs.size})
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {refsLoading ? (
            <div className="p-6 space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-slate-100 dark:bg-zinc-800 rounded-xl shimmer" />
              ))}
            </div>
          ) : refs.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                <FolderOpen className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-2">
                No references yet
              </h3>
              <p className="text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                Upload reference papers to build your private dataset for plagiarism checks.
              </p>
            </div>
          ) : (
            <div className="p-4 sm:p-6">
              <ReferenceDatasetBrowser
                refs={refs}
                accent="emerald"
                selectedRefs={selectedRefs}
                onToggleSelect={toggleSelect}
                onToggleSelectFolder={toggleSelectFolder}
                onRequestDelete={(path) => setConfirmTarget(path)}
                deleting={deleting}
              />
            </div>
          )}
        </motion.div>

        {/* Confirm Modal */}
        <ConfirmModal
          open={!!confirmTarget}
          title="Delete Reference"
          message={`Are you sure you want to delete "${confirmTarget}"? This action cannot be undone.`}
          onConfirm={() => confirmTarget && handleDelete(confirmTarget)}
          onCancel={() => setConfirmTarget(null)}
        />

        <ConfirmModal
          open={confirmBulkDelete}
          title="Delete Selected References"
          message={`Are you sure you want to delete ${selectedRefs.size} selected file${selectedRefs.size !== 1 ? "s" : ""}? This action cannot be undone.`}
          confirmText={`Delete ${selectedRefs.size}`}
          onConfirm={handleDeleteSelected}
          onCancel={() => setConfirmBulkDelete(false)}
        />
      </motion.div>
    </div>
  );
}
