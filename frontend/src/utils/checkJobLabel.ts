import type { BackgroundJob } from "../types";

type CheckJobLike = Pick<
  BackgroundJob,
  "job_type" | "payload_json" | "message" | "progress_current" | "progress_total"
>;

export function parseCheckJobPayload(payload_json?: string | null): Record<string, unknown> | null {
  if (!payload_json) return null;
  try {
    return JSON.parse(payload_json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Human-readable document label for an active plagiarism check job. */
export function getCheckProgressDocumentLabel(job: CheckJobLike | null): string | null {
  if (!job) return null;
  const p = parseCheckJobPayload(job.payload_json);

  if (job.job_type === "check_pdf") {
    const fn = (p?.filename ?? p?.original_filename) as string | undefined;
    const trimmed = fn?.trim();
    return trimmed || "PDF check";
  }

  if (job.job_type === "check_text") {
    const len = typeof p?.length === "number" ? p.length : null;
    return len != null ? `Pasted text (${len.toLocaleString()} characters)` : "Pasted text check";
  }

  if (job.job_type === "check_bulk") {
    const files = Array.isArray(p?.files) ? (p.files as string[]) : [];
    const idx = job.progress_current;
    if (files.length > 0 && idx >= 0 && idx < files.length) {
      return files[idx];
    }
    const msg = job.message ?? "";
    const m = msg.match(/^Analyzing\s+(.+?)\s+\(\d+\/\d+\)/);
    if (m?.[1]) return m[1].trim();
    if (files.length > 0) return `Bulk check (${files.length} files)`;
    return "Bulk check";
  }

  return null;
}

export function getBulkFileNamesFromPayload(payload_json?: string | null): string[] {
  const p = parseCheckJobPayload(payload_json);
  if (!p || !Array.isArray(p.files)) return [];
  return (p.files as unknown[]).filter((x): x is string => typeof x === "string");
}
