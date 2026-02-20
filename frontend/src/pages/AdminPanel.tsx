import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../api/client";
import UploadZone from "../components/upload/UploadZone";
import ConfirmModal from "../components/ui/ConfirmModal";
import type { UploadResponse, UserInfo } from "../types";

interface RefFile {
  filename: string;
  chunks: number;
}

export default function AdminPanel() {
  /* ── Reference state ─────────────────────────── */
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [refs, setRefs] = useState<RefFile[]>([]);
  const [refsLoading, setRefsLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);

  /* ── User management state ───────────────────── */
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [promoting, setPromoting] = useState<number | null>(null);

  /* ── Fetch refs ──────────────────────────────── */
  const fetchRefs = useCallback(async () => {
    setRefsLoading(true);
    try {
      const { data } = await api.get<RefFile[]>("/references/global");
      setRefs(data);
    } catch {
      /* ignore */
    } finally {
      setRefsLoading(false);
    }
  }, []);

  /* ── Fetch users ─────────────────────────────── */
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const { data } = await api.get<UserInfo[]>("/auth/users");
      setUsers(data);
    } catch {
      /* ignore */
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRefs();
    fetchUsers();
  }, [fetchRefs, fetchUsers]);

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

    let success = 0;
    let failed = 0;
    for (const file of files) {
      const form = new FormData();
      form.append("file", file);
      form.append("is_admin", "true");
      try {
        await api.post<UploadResponse>("/references/upload", form);
        success++;
      } catch {
        failed++;
      }
    }
    if (success) toast.success(`Uploaded ${success} file${success > 1 ? "s" : ""} to global corpus.`);
    if (failed) toast.error(`${failed} file${failed > 1 ? "s" : ""} failed.`);
    setFiles([]);
    setLoading(false);
    fetchRefs();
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

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
        Admin Panel
      </h1>

      {/* ─── GLOBAL CORPUS ────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
          Global Corpus
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          Upload reference PDFs to the admin global dataset. These will be
          accessible to all users for plagiarism checks.
        </p>

        {/* Upload section */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow p-6 space-y-4">
          <UploadZone
            onFile={handleAdd}
            label="Drop reference PDFs here, or click to browse (multiple allowed)"
            multiple
          />

          {files.length > 0 && (
            <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-1">
              {files.map((f, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="text-purple-500">&#x2022;</span>
                  {f.name}{" "}
                  <span className="text-slate-400">
                    ({(f.size / 1024).toFixed(1)} KB)
                  </span>
                  <button
                    onClick={() =>
                      setFiles((prev) => prev.filter((_, idx) => idx !== i))
                    }
                    className="text-red-400 hover:text-red-600 text-xs ml-auto"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          <button
            onClick={handleUploadAll}
            disabled={files.length === 0 || loading}
            className="bg-purple-600 hover:bg-purple-700 text-white font-semibold px-6 py-2 rounded-lg transition disabled:opacity-50"
          >
            {loading
              ? "Ingesting..."
              : `Upload ${files.length} file${files.length !== 1 ? "s" : ""} to Global Corpus`}
          </button>
        </div>

        {/* Existing global references */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow p-6">
          <h3 className="text-md font-semibold text-slate-800 dark:text-slate-100 mb-3">
            Global Corpus References
          </h3>

          {refsLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-slate-100 dark:bg-slate-700 rounded animate-pulse" />
              ))}
            </div>
          ) : refs.length === 0 ? (
            <p className="text-sm text-slate-400 italic">
              No reference papers in the global corpus yet.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-400 mb-2">
                {refs.length} file{refs.length !== 1 ? "s" : ""} &middot;{" "}
                {refs.reduce((sum, r) => sum + r.chunks, 0)} total chunks
              </p>
              <ul className="divide-y divide-slate-100 dark:divide-slate-700 text-sm">
                {refs.map((r) => (
                  <li
                    key={r.filename}
                    className="flex items-center justify-between py-2 group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <svg className="w-4 h-4 text-purple-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                        {r.filename}
                      </span>
                      <span className="text-slate-400 text-xs flex-shrink-0">
                        {r.chunks} chunks
                      </span>
                    </div>
                    <button
                      onClick={() => setConfirmTarget(r.filename)}
                      disabled={deleting === r.filename}
                      title={`Delete ${r.filename}`}
                      className="ml-3 flex-shrink-0 text-slate-300 hover:text-red-500 transition disabled:opacity-50"
                    >
                      {deleting === r.filename ? (
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                        </svg>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ─── USER MANAGEMENT ──────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
          User Management
        </h2>
        <p className="text-slate-500 dark:text-slate-400 text-sm">
          View registered users and promote them to admin role.
        </p>

        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow overflow-hidden">
          {usersLoading ? (
            <div className="p-6 space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-slate-100 dark:bg-slate-700 rounded animate-pulse" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <p className="p-6 text-sm text-slate-400 italic">No users found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-700 text-slate-500 dark:text-slate-300 text-xs uppercase tracking-wide">
                    <th className="text-left px-5 py-3">Name</th>
                    <th className="text-left px-3 py-3">NSU ID</th>
                    <th className="text-left px-3 py-3">Email</th>
                    <th className="text-center px-3 py-3">Role</th>
                    <th className="text-left px-3 py-3">Joined</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors">
                      <td className="px-5 py-3 font-medium text-slate-700 dark:text-slate-200">
                        {u.full_name}
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                        {u.nsu_id}
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                        {u.email}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span
                          className={`text-xs font-semibold px-2 py-1 rounded ${
                            u.role === "admin"
                              ? "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-400 text-xs">
                        {u.created_at
                          ? new Date(u.created_at).toLocaleDateString()
                          : "\u2014"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {u.role !== "admin" && (
                          <button
                            onClick={() => handlePromote(u.id)}
                            disabled={promoting === u.id}
                            className="text-purple-600 hover:text-purple-800 font-medium text-xs transition disabled:opacity-50"
                          >
                            {promoting === u.id ? "Promoting..." : "Promote to Admin"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Confirm delete modal */}
      <ConfirmModal
        open={!!confirmTarget}
        title="Delete Global Reference"
        message={`Delete "${confirmTarget}" from the global corpus? All users will lose access.`}
        onConfirm={() => confirmTarget && handleDelete(confirmTarget)}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
