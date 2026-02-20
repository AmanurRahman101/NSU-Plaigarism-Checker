import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import UploadZone from "../components/upload/UploadZone";
import type { UploadResponse } from "../types";

interface RefFile {
  filename: string;
  chunks: number;
}

export default function AdminPanel() {
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [refs, setRefs] = useState<RefFile[]>([]);
  const [refsLoading, setRefsLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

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

  useEffect(() => {
    fetchRefs();
  }, [fetchRefs]);

  const existingNames = new Set(refs.map((r) => r.filename));
  const queuedNames = new Set(files.map((f) => f.name));

  const handleAdd = (file: File) => {
    if (existingNames.has(file.name) || queuedNames.has(file.name)) {
      if (existingNames.has(file.name)) {
        setResults((prev) => [
          ...prev,
          `⚠ "${file.name}" already exists in the global corpus — skipped.`,
        ]);
      }
      return;
    }
    setFiles((prev) => [...prev, file]);
  };

  const handleUploadAll = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setResults([]);

    const msgs: string[] = [];
    for (const file of files) {
      const form = new FormData();
      form.append("file", file);
      form.append("is_admin", "true");
      try {
        const { data } = await api.post<UploadResponse>(
          "/references/upload",
          form
        );
        msgs.push(`✓ ${file.name}: ${data.message}`);
      } catch {
        msgs.push(`✗ ${file.name}: FAILED`);
      }
    }
    setResults(msgs);
    setFiles([]);
    setLoading(false);
    fetchRefs();
  };

  const handleDelete = async (filename: string) => {
    if (
      !window.confirm(
        `Delete "${filename}" from the global corpus? All users will lose access to this reference.`
      )
    )
      return;
    setDeleting(filename);
    try {
      await api.delete("/references/delete-global", { data: { filename } });
      setResults([`✓ Deleted "${filename}" from the global corpus.`]);
      fetchRefs();
    } catch {
      setResults([`✗ Failed to delete "${filename}".`]);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">
        Admin &mdash; Global Corpus
      </h1>
      <p className="text-slate-500 text-sm">
        Upload reference PDFs to the admin global dataset. These will be
        accessible to all users for plagiarism checks.
      </p>

      {/* Upload section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow p-6 space-y-4">
        <UploadZone
          onFile={handleAdd}
          label="Drop reference PDFs here, or click to browse (multiple allowed)"
          multiple
        />

        {files.length > 0 && (
          <ul className="text-sm text-slate-600 space-y-1">
            {files.map((f, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="text-blue-500">&#x2022;</span>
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

      {/* Upload / action results */}
      {results.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-1 text-sm text-blue-800">
          {results.map((r, i) => (
            <p key={i}>{r}</p>
          ))}
        </div>
      )}

      {/* Existing global references */}
      <div className="bg-white rounded-xl border border-slate-200 shadow p-6">
        <h2 className="text-lg font-semibold text-slate-800 mb-3">
          Global Corpus References
        </h2>

        {refsLoading ? (
          <p className="text-sm text-slate-400">Loading...</p>
        ) : refs.length === 0 ? (
          <p className="text-sm text-slate-400 italic">
            No reference papers in the global corpus yet.
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-400 mb-2">
              {refs.length} file{refs.length !== 1 ? "s" : ""} &middot;{" "}
              {refs.reduce((sum, r) => sum + r.chunks, 0)} total chunks in the
              global dataset
            </p>
            <ul className="divide-y divide-slate-100 text-sm">
              {refs.map((r) => (
                <li
                  key={r.filename}
                  className="flex items-center justify-between py-2 group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <svg
                      className="w-4 h-4 text-purple-400 flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <span className="text-slate-700 font-medium truncate">
                      {r.filename}
                    </span>
                    <span className="text-slate-400 text-xs flex-shrink-0">
                      {r.chunks} chunks
                    </span>
                  </div>
                  <button
                    onClick={() => handleDelete(r.filename)}
                    disabled={deleting === r.filename}
                    title={`Delete ${r.filename}`}
                    className="ml-3 flex-shrink-0 text-slate-300 hover:text-red-500 transition disabled:opacity-50"
                  >
                    {deleting === r.filename ? (
                      <svg
                        className="w-4 h-4 animate-spin"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
