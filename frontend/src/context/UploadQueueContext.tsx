import { createContext, useContext, useState, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import toast from "react-hot-toast";
import api from "../api/client";
import type { BackgroundJob } from "../types";
import type { QueuedUploadItem } from "../components/upload/UploadZone";

export type UploadBatchSource = "admin" | "private";

export type UploadBatch = {
  id: string;
  source: UploadBatchSource;
  files: QueuedUploadItem[];
  title?: string;
  status: "pending" | "uploading" | "queued" | "completed" | "error" | "cancelled";
  job_id?: string;
  progress_current?: number;
  progress_total?: number;
  message?: string;
  queue_position?: number;
};

interface UploadQueueContextType {
  batches: UploadBatch[];
  addBatch: (source: UploadBatchSource, files: QueuedUploadItem[]) => void;
  removeBatch: (id: string) => void;
  cancelBatch: (id: string) => void;
}

const UploadQueueContext = createContext<UploadQueueContextType | undefined>(undefined);

function updateBatchIfChanged(
  prev: UploadBatch[],
  id: string,
  updater: (batch: UploadBatch) => UploadBatch,
): UploadBatch[] {
  let changed = false;
  const next = prev.map((b) => {
    if (b.id !== id) return b;
    const updated = updater(b);
    const same =
      updated === b ||
      (updated.status === b.status &&
        updated.job_id === b.job_id &&
        updated.progress_current === b.progress_current &&
        updated.progress_total === b.progress_total &&
        updated.message === b.message &&
        updated.queue_position === b.queue_position);
    if (same) return b;
    changed = true;
    return updated;
  });
  return changed ? next : prev;
}

export function UploadQueueProvider({ children }: { children: ReactNode }) {
  const [batches, setBatches] = useState<UploadBatch[]>([]);
  const batchesRef = useRef(batches);

  useEffect(() => {
    batchesRef.current = batches;
  }, [batches]);

  // Submit every pending batch to the server immediately so each gets
  // a persistent job_id.  The backend dispatcher serialises execution
  // (one running upload at a time), so extra batches sit as "queued"
  // in the DB — surviving page refreshes.
  const batchKey = batches
    .filter(b => b.status === "pending")
    .map(b => b.id)
    .join(",");

  useEffect(() => {
    const pending = batchesRef.current.filter(b => b.status === "pending");
    if (pending.length === 0) return;

    let cancelled = false;

    // Mark all pending → "uploading" (optimistic, while we POST)
    setBatches(prev =>
      prev.map(b =>
        b.status === "pending"
          ? { ...b, status: "uploading" as const, message: "Submitting to server..." }
          : b,
      ),
    );

    const submitAll = async () => {
      for (const batch of pending) {
        if (cancelled) return;
        const form = new FormData();
        batch.files.forEach(q => form.append("files", q.file));
        form.append("relative_paths", JSON.stringify(batch.files.map(q => q.logicalPath)));
        form.append("is_admin", batch.source === "admin" ? "true" : "false");

        try {
          const { data } = await api.post<BackgroundJob>("/references/upload-job", form);
          if (cancelled) return;
          const serverStatus = data.status === "queued" ? ("queued" as const) : ("uploading" as const);
          setBatches(prev =>
            prev.map(b =>
              b.id === batch.id
                ? {
                    ...b,
                    status: serverStatus,
                    job_id: data.job_id,
                    progress_current: data.progress_current ?? 0,
                    progress_total: data.progress_total ?? batch.files.length,
                    message: serverStatus === "queued" ? "Queued — waiting to start" : (data.message || "Uploading..."),
                  }
                : b,
            ),
          );
        } catch {
          if (cancelled) return;
          toast.error(`Failed to submit "${batch.title ?? "upload"}".`);
          setBatches(prev =>
            prev.map(b =>
              b.id === batch.id ? { ...b, status: "error" as const, message: "Failed to submit" } : b,
            ),
          );
        }
      }
    };
    submitAll();

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchKey]);

  // Poll active batches.  Mount-only effect — uses batchesRef to read
  // current state so the deps array stays at [] (avoids HMR size mismatch).
  // When idle (no active batches), it sleeps longer to avoid wasted work.
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    let stopped = false;
    const toastsShown = new Set<string>();

    const POLL_ACTIVE = 1500;
    const POLL_IDLE = 10000;

    const applyResult = (activeBatch: UploadBatch, data: BackgroundJob) => {
      if (data.status === "completed") {
        if (!toastsShown.has(activeBatch.id)) {
          toastsShown.add(activeBatch.id);
          const parsed = data.result_json
            ? (JSON.parse(data.result_json) as { items?: Array<{ status: string }> })
            : {};
          const items = parsed.items ?? [];
          const ok = items.filter(i => i.status === "completed").length;
          const skip = items.filter(i => i.status === "skipped").length;
          const fail = items.filter(i => i.status === "failed").length;
          if (ok) toast.success(`Uploaded ${ok} file(s).`);
          if (skip) toast(`${skip} file(s) skipped (already exists).`, { icon: "ℹ️" });
          if (fail) toast.error(`${fail} file(s) failed.`);
        }
        setBatches(prev =>
          updateBatchIfChanged(prev, activeBatch.id, b => ({
            ...b, status: "completed",
            progress_current: data.progress_current ?? data.progress_total ?? b.progress_total,
            progress_total: data.progress_total ?? b.progress_total,
            message: "Done",
          })),
        );
        setTimeout(() => setBatches(prev => prev.filter(b => b.id !== activeBatch.id)), 5000);
      } else if (data.status === "failed") {
        if (!toastsShown.has(activeBatch.id)) { toastsShown.add(activeBatch.id); toast.error(data.error_text || "Upload failed."); }
        setBatches(prev => updateBatchIfChanged(prev, activeBatch.id, b => ({ ...b, status: "error", message: data.error_text || "Failed" })));
      } else if (data.status === "cancelled") {
        if (!toastsShown.has(activeBatch.id)) { toastsShown.add(activeBatch.id); toast("Upload cancelled."); }
        setBatches(prev => updateBatchIfChanged(prev, activeBatch.id, b => ({ ...b, status: "cancelled", message: "Cancelled" })));
        setTimeout(() => setBatches(prev => prev.filter(b => b.id !== activeBatch.id)), 4000);
      } else if (data.status === "running") {
        setBatches(prev => updateBatchIfChanged(prev, activeBatch.id, b => ({
          ...b, status: "uploading",
          progress_current: data.progress_current ?? b.progress_current,
          progress_total: data.progress_total ?? b.progress_total,
          message: data.message || "Uploading...",
        })));
      } else {
        setBatches(prev => updateBatchIfChanged(prev, activeBatch.id, b => ({
          ...b, status: "queued",
          progress_current: data.progress_current ?? b.progress_current,
          progress_total: data.progress_total ?? b.progress_total,
          message: "Queued — waiting to start",
        })));
      }
    };

    const poll = async () => {
      const active = batchesRef.current.filter(
        b => (b.status === "uploading" || b.status === "queued") && b.job_id,
      );

      if (active.length === 0) {
        if (!stopped) timeout = setTimeout(poll, POLL_IDLE);
        return;
      }

      const results = await Promise.allSettled(
        active.map(b => api.get<BackgroundJob>(`/references/jobs/${b.job_id}`).then(r => ({ batch: b, data: r.data }))),
      );

      if (stopped) return;
      for (const r of results) {
        if (r.status === "fulfilled") applyResult(r.value.batch, r.value.data);
      }

      timeout = setTimeout(poll, POLL_ACTIVE);
    };

    poll();
    return () => { stopped = true; clearTimeout(timeout); };
  }, []);

  // Restore ALL active (queued + running) reference jobs on mount
  useEffect(() => {
    let mounted = true;
    const restore = async () => {
      try {
        const { data } = await api.get<BackgroundJob[]>("/references/jobs/active");
        if (!data.length || !mounted) return;

        setBatches(prev => {
          const existingJobIds = new Set(prev.map(b => b.job_id).filter(Boolean));
          const toAdd: UploadBatch[] = [];

          for (const job of data) {
            if (job.status !== "queued" && job.status !== "running") continue;
            if (existingJobIds.has(job.job_id)) continue;

            let parsed: { owner?: string; filenames?: string[]; logical_paths?: string[] } = {};
            try {
              if (job.payload_json) parsed = JSON.parse(job.payload_json);
            } catch { /* ignore */ }

            const source: UploadBatchSource = parsed.owner === "admin" ? "admin" : "private";
            const names: string[] = parsed.logical_paths || parsed.filenames || [];
            const cnt = job.progress_total || names.length || 1;

            let title = "Restored Upload";
            if (names.length === 1) {
              title = names[0];
            } else if (names.length > 1) {
              const first = names[0] || "";
              if (first.includes("/")) {
                const folder = first.split("/")[0];
                const allSame = names.every(n => n.startsWith(`${folder}/`));
                if (allSame) title = `${folder} (${names.length} files)`;
                else title = `${names.length} files`;
              } else {
                title = `${names.length} files`;
              }
            }

            toAdd.push({
              id: job.job_id,
              source,
              title,
              files: new Array(cnt).fill(null).map((_, i) => ({
                file: new File([], names[i] || `file-${i}`),
                logicalPath: names[i] || `file-${i}`,
              } as QueuedUploadItem)),
              status: job.status === "running" ? "uploading" : "queued",
              job_id: job.job_id,
              progress_current: job.progress_current,
              progress_total: job.progress_total,
              message: job.message || (job.status === "queued" ? "Queued — waiting to start" : "Restored session"),
            });
          }

          return toAdd.length ? [...prev, ...toAdd] : prev;
        });
      } catch { /* ignore */ }
    };
    restore();
    return () => { mounted = false; };
  }, []);

  const addBatch = (source: UploadBatchSource, files: QueuedUploadItem[]) => {
    if (files.length === 0) return;
    
    // Determine a descriptive title
    let title = files.length > 1 ? `${files.length} files` : files[0].file.name;
    if (files.length > 1 && files[0].logicalPath.includes("/")) {
      const firstFolder = files[0].logicalPath.split("/")[0];
      const allInSameFolder = files.every(f => f.logicalPath.startsWith(`${firstFolder}/`));
      if (allInSameFolder) {
        title = `${firstFolder} (${files.length} files)`;
      }
    }
      
    setBatches(prev => [...prev, {
      id: Math.random().toString(36).substring(7),
      source,
      files,
      title: title,
      status: "pending",
      message: "Queued",
      progress_current: 0,
      progress_total: files.length
    }]);
    toast.success("Folder added to upload queue.");
  };

  const removeBatch = (id: string) => {
    setBatches(prev => prev.filter(b => b.id !== id));
  };

  const cancelBatch = async (id: string) => {
    const latestBatches = batchesRef.current;
    const batch = latestBatches.find(b => b.id === id);
    if (!batch) return;
    if ((batch.status === "uploading" || batch.status === "queued") && batch.job_id) {
      try {
        await api.post(`/references/jobs/${batch.job_id}/cancel`);
        toast("Job cancellation requested.");
      } catch (e) {
        toast.error("Failed to cancel job.");
      }
    } else {
      setBatches(prev => prev.filter(b => b.id !== id));
      toast.success("Removed from queue.");
    }
  };

  return (
    <UploadQueueContext.Provider value={{ batches, addBatch, removeBatch, cancelBatch }}>
      {children}
    </UploadQueueContext.Provider>
  );
}

export function useUploadQueue() {
  const context = useContext(UploadQueueContext);
  if (context === undefined) {
    throw new Error("useUploadQueue must be used within an UploadQueueProvider");
  }
  return context;
}
