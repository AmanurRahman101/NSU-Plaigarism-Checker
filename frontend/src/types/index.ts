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

// ── Auth ─────────────────────────────────────────────────────────

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user_id: number;
  username: string;
  role: string;
}

export interface AuthState {
  token: string | null;
  userId: number | null;
  username: string | null;
  role: string | null;
}

// ── Upload ───────────────────────────────────────────────────────

export interface UploadResponse {
  message: string;
  chunks_added: number;
}
