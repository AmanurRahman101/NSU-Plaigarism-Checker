// ── Similarity labels ─────────────────────────────────────────────

export type SimilarityLabel =
  | "DIRECT_COPY"
  | "HIGH_SIMILARITY"
  | "MODERATE_SIMILARITY"
  | "LOW_SIMILARITY";

// ── Plagiarism report payload ────────────────────────────────────

export interface SentenceMatch {
  test_sentence: string;
  source_text: string;
  source_file: string;
  source_page: number;
  similarity: number; // 0-100
  label: SimilarityLabel;
  ai_explanation?: string | null;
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
  pages: PageResult[];
}

// ── Full-document paragraph (for rendering the entire uploaded text) ──

export interface DocumentParagraph {
  text: string;
  matchId: number | null; // 1-based index into allMatches, or null for clean text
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
  created_at: string;
}

export interface CheckHistoryDetail extends CheckHistoryItem {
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
