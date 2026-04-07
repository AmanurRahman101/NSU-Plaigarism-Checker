import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { useSearchParams } from "react-router-dom";
import { 
  Check,
  Upload, 
  Trash2, 
  Users, 
  Database, 
  Crown, 
  ShieldOff,
  FileText, 
  X,
  Search
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import UploadZone from "../components/upload/UploadZone";
import ConfirmModal from "../components/ui/ConfirmModal";
import { formatFileSize } from "../utils/formatFileSize";
import type { BackgroundJob, UserInfo } from "../types";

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

export default function AdminPanel() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isCentralAdmin } = useAuth();
  /* ── Reference state ─────────────────────────── */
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
  const [activeTab, setActiveTab] = useState<"corpus" | "users">(
    searchParams.get("tab") === "users" ? "users" : "corpus"
  );

  /* ── User management state ───────────────────── */
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [promoting, setPromoting] = useState<number | null>(null);
  const [demoting, setDemoting] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  /* ── Fetch refs ──────────────────────────────── */
  const fetchRefs = useCallback(async () => {
    const shouldShowLoading = refs.length === 0;
    setRefsLoading(shouldShowLoading);
    try {
      const { data } = await api.get<RefFile[]>("/references/global");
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
  }, [refs.length]);

  /* ── Fetch users ─────────────────────────────── */
  const fetchUsers = useCallback(async () => {
    const shouldShowLoading = users.length === 0;
    setUsersLoading(shouldShowLoading);
    try {
      const { data } = await api.get<UserInfo[]>("/auth/users");
      setUsers(data);
    } catch {
      /* ignore */
    } finally {
      setUsersLoading(false);
    }
  }, [users.length]);

  /* Both tabs are always mounted (CSS show/hide), so load both on mount */
  useEffect(() => {
    fetchRefs();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchUsers();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          if (success) toast.success(`Uploaded ${success} file${success > 1 ? "s" : ""} to global corpus.`);
          if (failed) toast.error(`${failed} file${failed > 1 ? "s" : ""} failed.`);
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

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "users" || tab === "corpus") {
      setActiveTab(tab);
    }
  }, [searchParams]);

  /* ── Reference upload ────────────────────────── */
  const existingNames = new Set(refs.map((r) => r.filename));
  const queuedNames = new Set(files.map((f) => f.name));

  const handleAdd = (file: File) => {
    if (existingNames.has(file.name) || queuedNames.has(file.name)) {
      if (existingNames.has(file.name)) {
        toast.error(`"${file.name}" already exists in the global corpus.`);
      }
      return;
    }
    setFiles((prev) => [...prev, file]);
  };

  const handleUploadAll = async () => {
    if (files.length === 0) return;
    setLoading(true);
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    form.append("is_admin", "true");
    try {
      const { data } = await api.post<BackgroundJob>("/references/upload-job", form);
      setActiveUploadJob(data);
      startUploadJobPolling(data.job_id);
      toast("Global upload is running in background.");
    } catch {
      setLoading(false);
      toast.error("Failed to start global upload.");
    }
  };

  const handleDelete = async (filename: string) => {
    setConfirmTarget(null);
    setDeleting(filename);
    try {
      await api.delete("/references/delete-global", { data: { filename } });
      toast.success(`Deleted "${filename}" from the global corpus.`);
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
        await api.delete("/references/delete-global", { data: { filename } });
        success++;
      } catch {
        failed++;
      }
    }
    if (success) toast.success(`Deleted ${success} reference${success > 1 ? "s" : ""}.`);
    if (failed) toast.error(`Failed to delete ${failed} reference${failed > 1 ? "s" : ""}.`);
    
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

  /* ── User promote ────────────────────────────── */
  const handlePromote = async (userId: number) => {
    setPromoting(userId);
    try {
      await api.post(`/auth/promote?user_id=${userId}`);
      toast.success("User promoted to admin.");
      fetchUsers();
    } catch {
      toast.error("Failed to promote user.");
    } finally {
      setPromoting(null);
    }
  };

  /* ── User demote (central admin only) ────────── */
  const handleDemote = async (userId: number) => {
    setDemoting(userId);
    try {
      await api.post(`/auth/demote?user_id=${userId}`);
      toast.success("Admin demoted to user.");
      fetchUsers();
    } catch {
      toast.error("Failed to demote admin.");
    } finally {
      setDemoting(null);
    }
  };

  const filteredUsers = users.filter(u => 
    u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.nsu_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleTabChange = (tab: "corpus" | "users") => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });

    // Data refresh is driven by activeTab effect to avoid duplicate fetch cycles.
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-8"
      >
        {/* Header */}
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-zinc-100">
              Admin Panel
            </h1>
            <p className="text-slate-500 dark:text-zinc-400 mt-1">
              Manage global corpus and user permissions
            </p>
          </div>
          <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-zinc-800 rounded-xl">
            <button
              onClick={() => handleTabChange("corpus")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === "corpus"
                  ? "bg-white dark:bg-zinc-700 text-slate-800 dark:text-zinc-100 shadow-sm"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Database className="w-4 h-4" />
              Corpus
            </button>
            <button
              onClick={() => handleTabChange("users")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === "users"
                  ? "bg-white dark:bg-zinc-700 text-slate-800 dark:text-zinc-100 shadow-sm"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-slate-300"
              }`}
            >
              <Users className="w-4 h-4" />
              Users & Roles
            </button>
          </div>
        </motion.div>

        {/* Corpus Tab */}
        <div className={activeTab === "corpus" ? "" : "hidden"}>
          <div className="space-y-6">
              {/* Upload Section */}
              <motion.div variants={itemVariants} className="glass rounded-2xl p-6">
                <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100 mb-4 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-blue-600" />
                  Upload to Global Corpus
                </h2>
                <UploadZone
                  onFile={handleAdd}
                  label="Drop reference PDFs here, or click to browse"
                  multiple
                  showRecentFiles={false}
                />
                {activeUploadJob && (activeUploadJob.status === "queued" || activeUploadJob.status === "running") && (
                  <div className="mt-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 px-4 py-3 text-sm text-blue-700 dark:text-blue-300">
                    {activeUploadJob.message ?? "Uploading to global corpus..."} ({activeUploadJob.progress_current}/{activeUploadJob.progress_total})
                  </div>
                )}

                {/* File Queue */}
                <AnimatePresence>
                  {files.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 space-y-2"
                    >
                      <p className="text-sm font-medium text-slate-600 dark:text-zinc-400 mb-2">
                        Files to upload ({files.length})
                      </p>
                      {files.map((file, index) => (
                        <motion.div
                          key={file.name}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 20 }}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-white/10"
                        >
                          <div className="flex items-center gap-3">
                            <FileText className="w-5 h-5 text-slate-400" />
                            <span className="text-sm text-slate-700 dark:text-zinc-300">{file.name}</span>
                            <span className="text-xs text-slate-400">({formatFileSize(file.size)})</span>
                          </div>
                          <button
                            onClick={() => setFiles(prev => prev.filter((_, i) => i !== index))}
                            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </motion.div>
                      ))}
                      <motion.button
                        onClick={handleUploadAll}
                        disabled={loading}
                        className="mt-4 w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                        whileTap={{ scale: 0.98 }}
                      >
                        {loading ? (
                          <motion.div
                            className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          />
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

              {/* References List */}
              <motion.div variants={itemVariants} className="glass rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-slate-200 dark:border-white/10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
                        <Database className="w-5 h-5 text-purple-600" />
                        Global Corpus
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
                          className={`selection-chip selection-chip--purple ${selectedRefs.size === refs.length && refs.length > 0 ? "is-active" : ""}`}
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
                      <div key={i} className="h-14 bg-slate-100 dark:bg-zinc-800 rounded-xl shimmer" />
                    ))}
                  </div>
                ) : refs.length === 0 ? (
                  <div className="p-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                      <Database className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-slate-500 dark:text-zinc-400">No reference papers in the global corpus yet.</p>
                  </div>
                ) : (
                  <div className="max-h-[28rem] overflow-y-auto divide-y divide-slate-200 dark:divide-white/10">
                    {refs.map((ref, index) => (
                      <motion.div
                        key={ref.filename}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className={`flex items-center justify-between p-4 transition-colors group ${selectedRefs.has(ref.filename) ? "bg-purple-50/80 dark:bg-purple-900/12" : "hover:bg-slate-50 dark:hover:bg-zinc-800/50"}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            aria-pressed={selectedRefs.has(ref.filename)}
                            aria-label={`Select ${ref.filename}`}
                            onClick={() => toggleSelect(ref.filename)}
                            className={`selection-toggle selection-toggle--purple shrink-0 ${selectedRefs.has(ref.filename) ? "is-active" : ""}`}
                          >
                            <span className="selection-indicator" aria-hidden="true">
                              <Check className="h-3.5 w-3.5" strokeWidth={3} />
                            </span>
                          </button>
                          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center flex-shrink-0">
                            <FileText className="w-5 h-5 text-purple-600 dark:text-purple-400" />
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
          </div>
        </div>

        <ConfirmModal
          open={!!confirmTarget}
          title="Delete Reference"
          message={`Are you sure you want to delete "${confirmTarget}" from the global corpus? This action cannot be undone.`}
          onConfirm={() => confirmTarget && handleDelete(confirmTarget)}
          onCancel={() => setConfirmTarget(null)}
        />

        <ConfirmModal
          open={confirmBulkDelete}
          title="Delete Selected References"
          message={`Are you sure you want to delete ${selectedRefs.size} selected file${selectedRefs.size !== 1 ? "s" : ""} from the global corpus? This action cannot be undone.`}
          confirmText={`Delete ${selectedRefs.size}`}
          onConfirm={handleDeleteSelected}
          onCancel={() => setConfirmBulkDelete(false)}
        />

        {/* Users Tab */}
        <div className={activeTab === "users" ? "" : "hidden"}>
          <div className="space-y-6">
              {/* Search */}
              <motion.div variants={itemVariants} className="glass rounded-2xl p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                      How user/admin assignment works
                    </p>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-1">
                      New accounts are created from the Sign Up page as regular users. The first account is the central admin and can both promote and demote users. Other admins can only promote users.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
                    <span className="px-2 py-1 rounded-full bg-slate-100 dark:bg-zinc-800">
                      Total: {users.length}
                    </span>
                    <span className="px-2 py-1 rounded-full bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400">
                      Admins: {users.filter((u) => u.role === "admin").length}
                    </span>
                    <span className="px-2 py-1 rounded-full bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400">
                      Users: {users.filter((u) => u.role !== "admin").length}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Search */}
              <motion.div variants={itemVariants} className="glass rounded-2xl p-4">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search users by name, NSU ID, or email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  />
                </div>
              </motion.div>

              {/* Users List */}
              <motion.div variants={itemVariants} className="glass rounded-2xl overflow-hidden">
                <div className="p-6 border-b border-slate-200 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
                      <Users className="w-5 h-5 text-blue-600" />
                      User Management
                    </h2>
                    <span className="text-sm text-slate-500 dark:text-zinc-400">
                      {filteredUsers.length} user{filteredUsers.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>

                {usersLoading ? (
                  <div className="p-6 space-y-3">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className="h-16 bg-slate-100 dark:bg-zinc-800 rounded-xl shimmer" />
                    ))}
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="p-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                      <Users className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-slate-500 dark:text-zinc-400">
                      {searchQuery ? "No users match your search." : "No users found."}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-white/10">
                    {filteredUsers.map((user, index) => (
                      <motion.div
                        key={user.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-bold flex-shrink-0 ${
                            user.role === "admin" 
                              ? "bg-gradient-to-br from-purple-500 to-purple-600 text-white" 
                              : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400"
                          }`}>
                            {user.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-800 dark:text-zinc-100">
                                {user.full_name}
                              </p>
                              {user.role === "admin" && (
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                                  (user.is_central_admin ?? user.is_owner)
                                    ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                                    : "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400"
                                }`}>
                                  <Crown className="w-3 h-3" />
                                  {(user.is_central_admin ?? user.is_owner) ? "Central admin" : "Admin"}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-slate-500 dark:text-zinc-400">
                              {user.nsu_id} · {user.email}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-sm text-slate-400 hidden sm:block">
                            Joined {formatDate(user.created_at)}
                          </span>
                          {user.role !== "admin" && (
                            <motion.button
                              onClick={() => handlePromote(user.id)}
                              disabled={promoting === user.id}
                              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/30 font-medium text-sm transition-colors disabled:opacity-50"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              {promoting === user.id ? (
                                <motion.div
                                  className="w-4 h-4 border-2 border-purple-500/30 border-t-purple-500 rounded-full"
                                  animate={{ rotate: 360 }}
                                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                />
                              ) : (
                                <>
                                  <Crown className="w-4 h-4" />
                                  Promote
                                </>
                              )}
                            </motion.button>
                          )}
                          {isCentralAdmin && user.role === "admin" && !(user.is_central_admin ?? user.is_owner) && (
                            <motion.button
                              onClick={() => handleDemote(user.id)}
                              disabled={demoting === user.id}
                              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 font-medium text-sm transition-colors disabled:opacity-50"
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                            >
                              {demoting === user.id ? (
                                <motion.div
                                  className="w-4 h-4 border-2 border-red-500/30 border-t-red-500 rounded-full"
                                  animate={{ rotate: 360 }}
                                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                />
                              ) : (
                                <>
                                  <ShieldOff className="w-4 h-4" />
                                  Demote
                                </>
                              )}
                            </motion.button>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
          </div>
        </div>

        {/* Confirm Modal */}
        <ConfirmModal
          open={!!confirmTarget}
          title="Delete Reference"
          message={`Are you sure you want to delete "${confirmTarget}"? This action cannot be undone.`}
          onConfirm={() => confirmTarget && handleDelete(confirmTarget)}
          onCancel={() => setConfirmTarget(null)}
        />
      </motion.div>
    </div>
  );
}
