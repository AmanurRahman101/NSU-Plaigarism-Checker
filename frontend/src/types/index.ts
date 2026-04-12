// ── Similarity labels ─────────────────────────────────────────────

export type SimilarityLabel =
  | "DIRECT_COPY"
  | "HIGH_SIMILARITY"
  | "MODERATE_SIMILARITY"
  | "LOW_SIMILARITY";

export interface MatchSourceCandidate {
  source_id: string;
  source_number: number;
  source_color: string;
  source_file: string;
  source_page: number;
  source_dataset: string;
  similarity: number;
  source_text: string;
}

export interface SourceSummary {
  source_id: string;
  source_number: number;
  source_color: string;
  source_file: string;
  source_dataset: string;
  matched_sentences: number;
  matched_pages: number[];
  contribution_percent: number;
  average_similarity: number;
  highest_similarity: number;
  preview_text: string;
}

// ── Plagiarism report payload ────────────────────────────────────

export interface SentenceMatch {
  match_id: string;
  document_page: number;
  sentence_index: number;
  test_sentence: string;
  source_text: string;
  source_id: string;
  source_number: number;
  source_color: string;
  source_dataset: string;
  source_file: string;
  source_page: number;
  similarity: number; // 0-100
  label: SimilarityLabel;
  ai_explanation?: string | null;
  alternatives: MatchSourceCandidate[];
}

export interface PageResult {
  page: number;
  total_sentences: number;
  flagged_sentences: number;
  high_similarity: number;
  moderate_similarity: number;
  matches: SentenceMatch[];
}

export interface PlagiarismReport {
  document_name: string;
  total_pages: number;
  total_sentences: number;
  total_flagged: number;
  overall_plagiarism_percent: number;
  source_overview: SourceSummary[];
  all_sources: SourceSummary[];
  pages: PageResult[];
}

// ── Auth ─────────────────────────────────────────────────────────

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user_id: number;
  nsu_id: string;
  full_name: string;
  email: string;
  role: string;
  // formerly `is_owner`; now represents a central/campus‑wide administrator
  is_central_admin: boolean;
  // keep the old field optionally for backwards compatibility
  is_owner?: boolean;
}

export interface AuthState {
  token: string | null;
  userId: number | null;
  nsuId: string | null;
  fullName: string | null;
  email: string | null;
  role: string | null;
  isCentralAdmin: boolean;
}

// ── Check History ────────────────────────────────────────────────

export interface CheckHistoryItem {
  id: number;
  document_name: string;
  overall_plagiarism_percent: number;
  total_pages: number;
  total_sentences: number;
  total_flagged: number;
  check_mode: "single" | "bulk" | "text";
  bulk_run_id?: string | null;
  checked_pdf_filename?: string | null;
  created_at: string;
}

export interface CheckHistoryDetail extends CheckHistoryItem {
  checked_pdf_filename?: string | null;
  report_json: string;
}

// ── References ───────────────────────────────────────────────────

export interface RefFile {
  filename: string;
  chunks: number;
}

// ── Upload ───────────────────────────────────────────────────────

export interface UploadResponse {
  message: string;
  chunks_added: number;
}

export interface BackgroundJob {
  job_id: string;
  job_type: "check_pdf" | "check_text" | "check_bulk" | "reference_upload";
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  progress_current: number;
  progress_total: number;
  payload_json?: string | null;
  message?: string | null;
  error_text?: string | null;
  result_json?: string | null;
  created_at: string;
  updated_at?: string | null;
  finished_at?: string | null;
  started_at?: string | null;
}

export interface JobCreationResponse extends BackgroundJob {
  queue_position: number;
  has_running_job_for_user: boolean;
}

export interface QueuedJobSummary {
  id: string;
  filename?: string | null;
  created_at: string;
  queue_position: number;
}

export interface JobSummaryResponse {
  running_job: BackgroundJob | null;
  queued_count: number;
  queued_jobs: QueuedJobSummary[];
}

// ── User Management ─────────────────────────────────────────────

export interface UserInfo {
  id: number;
  nsu_id: string;
  full_name: string;
  email: string;
  role: string;
  is_owner: boolean;
  is_central_admin?: boolean;
  created_at: string;
}