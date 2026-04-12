import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { Check, FolderOpen, FileText, Trash2, X, Upload, Database } from "lucide-react";
import api from "../api/client";
import UploadZone from "../components/upload/UploadZone";
import ConfirmModal from "../components/ui/ConfirmModal";
import type { BackgroundJob } from "../types";

interface RefFile {
  filename: string;
  chunks: number;
}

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
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [refs, setRefs] = useState<RefFile[]>([]);
  const [refsLoading, setRefsLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [selectedRefs, setSelectedRefs] = useState<Set<string>>(new Set());
  const [activeUploadJob, setActiveUploadJob] = useState<BackgroundJob | null>(null);

  /* ── Fetch existing references ─────────────────────────────── */
  const fetchRefs = useCallback(async () => {
    setRefsLoading(true);
    try {
      const { data } = await api.get<RefFile[]>("/references/mine");
      setRefs(data);
      // Clean up selection if some files no longer exist
      const availableNames = new Set(data.map((r: RefFile) => r.filename));
      setSelectedRefs((prev) => {
        const next = new Set(prev);
        for (const name of next) {
          if (!availableNames.has(name)) next.delete(name);
        }
        return next;
      });
    } catch {
      /* ignore */
    } finally {
      setRefsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRefs();
  }, [fetchRefs]);

  const fetchRefsRef = useRef(fetchRefs);
  fetchRefsRef.current = fetchRefs;

  const startUploadJobPolling = useCallback((jobId: string) => {
    const poll = async () => {
      try {
        const { data } = await api.get<BackgroundJob>(`/references/jobs/${jobId}`);
        setActiveUploadJob(data);
        setLoading(data.status === "queued" || data.status === "running");
        if (data.status === "queued" || data.status === "running") {
          setTimeout(poll, 1500);
          return;
        }
        if (data.status === "completed") {
          const parsed = data.result_json ? JSON.parse(data.result_json) as { items?: Array<{ status: string }> } : {};
          const items = parsed.items ?? [];
          const success = items.filter((i) => i.status === "completed").length;
          const failed = items.filter((i) => i.status === "failed").length;
          if (success) toast.success(`Uploaded ${success} file${success > 1 ? "s" : ""} successfully.`);
          if (failed) toast.error(`${failed} file${failed > 1 ? "s" : ""} failed to upload.`);
          setFiles([]);
          fetchRefsRef.current();
        } else if (data.status === "failed") {
          toast.error(data.error_text || "Upload failed.");
        } else if (data.status === "cancelled") {
          toast("Upload cancelled.");
        }
      } catch {
        setLoading(false);
      }
    };
    poll();
  }, []);

  const startUploadJobPollingRef = useRef(startUploadJobPolling);
  startUploadJobPollingRef.current = startUploadJobPolling;

  // Restore active upload job on mount — runs exactly once
  useEffect(() => {
    const restore = async () => {
      try {
        const { data } = await api.get<BackgroundJob[]>("/references/jobs/active");
        if (!data.length) return;
        setActiveUploadJob(data[0]);
        setLoading(data[0].status === "queued" || data[0].status === "running");
        startUploadJobPollingRef.current(data[0].job_id);
      } catch {
        // ignore
      }
    };
    restore();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Add files (with duplicate guard) ──────────────────────── */
  const existingNames = new Set(refs.map((r) => r.filename));
  const queuedNames = new Set(files.map((f) => f.name));

  const handleAdd = (file: File) => {
    if (existingNames.has(file.name) || queuedNames.has(file.name)) {
      if (existingNames.has(file.name)) {
        toast.error(`"${file.name}" already exists in your references.`);
      }
      return;
    }
    setFiles((prev) => [...prev, file]);
  };

  /* ── Upload all queued files ───────────────────────────────── */
  const handleUploadAll = async () => {
    if (files.length === 0) return;
    setLoading(true);
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    form.append("is_admin", "false");
    try {
      const { data } = await api.post<BackgroundJob>("/references/upload-job", form);
      setActiveUploadJob(data);
      startUploadJobPolling(data.job_id);
      toast("Upload is running in background.");
    } catch {
      setLoading(false);
      toast.error("Failed to start upload.");
    }
  };

  /* ── Delete a reference ────────────────────────────────────── */
  const handleDelete = async (filename: string) => {
    setConfirmTarget(null);
    setDeleting(filename);
    try {
      await api.delete("/references/delete", { data: { filename } });
      toast.success(`Deleted "${filename}".`);
      fetchRefs();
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
    
    // Clear selections that were successfully deleted (actually fetchRefs handles cleanup of selection via availableNames)
    fetchRefs();
    setDeletingBulk(false);
  };

  const toggleSelectAll = () => {
    if (selectedRefs.size === refs.length) {
      setSelectedRefs(new Set());
    } else {
      setSelectedRefs(new Set(refs.map((r) => r.filename)));
    }
  };

  const toggleSelect = (filename: string) => {
    const next = new Set(selectedRefs);
    if (next.has(filename)) {
      next.delete(filename);
    } else {
      next.add(filename);
    }
    setSelectedRefs(next);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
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
        <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-3 gap-4">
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
          <div className="glass rounded-2xl p-4 col-span-2 sm:col-span-1">
            <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100">
              {files.length > 0 ? files.length : "Ready"}
            </p>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              {files.length > 0 ? "Files Queued" : "To Upload"}
            </p>
          </div>
        </motion.div>

        {/* Upload Section */}
        <motion.div variants={itemVariants} className="glass rounded-2xl p-6 sm:p-8 pb-28 sm:pb-8">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-4 flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-600" />
            Upload References
          </h2>
          <UploadZone
            onFile={handleAdd}
            label="Drop your reference PDFs here, or click to browse"
            multiple
            showRecentFiles={false}
          />
          {activeUploadJob && (activeUploadJob.status === "queued" || activeUploadJob.status === "running") && (
            <div className="mt-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 px-4 py-3 text-sm text-blue-700 dark:text-blue-300">
              {activeUploadJob.message ?? "Uploading references..."} ({activeUploadJob.progress_current}/{activeUploadJob.progress_total})
            </div>
          )}

          {/* File Queue */}
          <AnimatePresence>
            {files.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-6 space-y-3"
              >
                <p className="text-sm font-medium text-slate-600 dark:text-zinc-400">
                  Files to upload ({files.length})
                </p>
                <div className="space-y-2">
                  {files.map((file, index) => (
                    <motion.div
                      key={file.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ delay: index * 0.05 }}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-white/10 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-700 dark:text-zinc-300 truncate">
                            {file.name}
                          </p>
                          <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                        className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-all"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  ))}
                </div>

                <motion.button
                  onClick={handleUploadAll}
                  disabled={loading}
                  className="mt-4 hidden sm:flex w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                >
                  {loading ? (
                    <>
                      <motion.div
                        className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      Upload {files.length} file{files.length !== 1 ? "s" : ""}
                    </>
                  )}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Sticky mobile upload action */}
        {files.length > 0 && (
          <motion.div className="sm:hidden fixed bottom-4 left-4 right-4 z-30" initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            <motion.button
              onClick={handleUploadAll}
              disabled={loading}
              className="w-full py-4 px-6 rounded-xl bg-blue-600 text-white font-semibold shadow-xl disabled:opacity-50"
              whileTap={{ scale: 0.98 }}
            >
              {loading ? "Uploading..." : `Upload ${files.length} file${files.length !== 1 ? "s" : ""}`}
            </motion.button>
          </motion.div>
        )}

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
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {refs.map((ref, index) => (
                <motion.div
                  key={ref.filename}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className={`flex items-center justify-between p-4 transition-colors group ${selectedRefs.has(ref.filename) ? "bg-emerald-50/75 dark:bg-emerald-900/10" : "hover:bg-slate-50 dark:hover:bg-zinc-800/50"}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      aria-pressed={selectedRefs.has(ref.filename)}
                      aria-label={`Select ${ref.filename}`}
                      onClick={() => toggleSelect(ref.filename)}
                      className={`selection-toggle selection-toggle--emerald shrink-0 ${selectedRefs.has(ref.filename) ? "is-active" : ""}`}
                    >
                      <span className="selection-indicator" aria-hidden="true">
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    </button>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="min-w-0 pr-4">
                      <p className="text-sm font-medium text-slate-700 dark:text-zinc-300 truncate" title={ref.filename}>
                        {ref.filename}
                      </p>
                      <p className="text-xs text-slate-500">{ref.chunks} chunks</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setConfirmTarget(ref.filename)}
                    disabled={deleting === ref.filename}
                    className="p-2 shrink-0 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-all disabled:opacity-50"
                  >
                    {deleting === ref.filename ? (
                      <motion.div
                        className="w-5 h-5 border-2 border-red-500/30 border-t-red-500 rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      />
                    ) : (
                      <Trash2 className="w-5 h-5" />
                    )}
                  </button>
                </motion.div>
              ))}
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
