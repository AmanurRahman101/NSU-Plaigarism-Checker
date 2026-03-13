import type { MatchSourceCandidate, PageResult, PlagiarismReport, SentenceMatch, SourceSummary } from "../types";

const fallbackColors = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#0ea5e9",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
];

type PartialReport = Partial<PlagiarismReport> & {
  pages?: Array<Partial<PageResult> & { matches?: Array<Partial<SentenceMatch>> }>;
};

function safeArray<T>(value: T[] | undefined | null): T[] {
  return Array.isArray(value) ? value : [];
}

function buildFallbackRegistry(report: PartialReport): Map<string, { number: number; color: string; dataset: string }> {
  const registry = new Map<string, { number: number; color: string; dataset: string }>();
  let index = 0;

  safeArray(report.pages).forEach((page) => {
    safeArray(page.matches).forEach((match) => {
      const key = match.source_id || `legacy:${match.source_file ?? "Unknown"}`;
      if (!registry.has(key)) {
        registry.set(key, {
          number: index + 1,
          color: fallbackColors[index % fallbackColors.length],
          dataset: match.source_dataset || "Corpus Match",
        });
        index += 1;
      }
    });
  });

  return registry;
}

function normalizeAlternatives(match: Partial<SentenceMatch>, fallback: { number: number; color: string; dataset: string }): MatchSourceCandidate[] {
  return safeArray(match.alternatives).map((candidate, index) => ({
    source_id: candidate.source_id || `${match.source_id || `legacy:${match.source_file ?? "Unknown"}`}:alt-${index}`,
    source_number: candidate.source_number || fallback.number,
    source_color: candidate.source_color || fallback.color,
    source_file: candidate.source_file || match.source_file || "Unknown Source",
    source_page: candidate.source_page || match.source_page || 0,
    source_dataset: candidate.source_dataset || fallback.dataset,
    similarity: candidate.similarity || 0,
    source_text: candidate.source_text || "",
  }));
}

export function normalizeReportPayload(rawReport: PartialReport): PlagiarismReport {
  const registry = buildFallbackRegistry(rawReport);

  const normalizedPages = safeArray(rawReport.pages).map((page, pageIndex) => ({
    page: page.page || pageIndex + 1,
    total_sentences: page.total_sentences || 0,
    flagged_sentences: page.flagged_sentences || safeArray(page.matches).length,
    high_similarity: page.high_similarity || 0,
    moderate_similarity: page.moderate_similarity || 0,
    matches: safeArray(page.matches).map((match, matchIndex) => {
      const sourceId = match.source_id || `legacy:${match.source_file ?? "Unknown"}`;
      const fallback = registry.get(sourceId) ?? {
        number: 1,
        color: fallbackColors[0],
        dataset: "Corpus Match",
      };

      return {
        match_id: match.match_id || `page-${page.page || pageIndex + 1}-sentence-${matchIndex}`,
        document_page: page.page || pageIndex + 1,
        sentence_index: match.sentence_index ?? matchIndex,
        test_sentence: match.test_sentence || "",
        source_text: match.source_text || "",
        source_id: sourceId,
        source_number: match.source_number || fallback.number,
        source_color: match.source_color || fallback.color,
        source_dataset: match.source_dataset || fallback.dataset,
        source_file: match.source_file || "Unknown Source",
        source_page: match.source_page || 0,
        similarity: match.similarity || 0,
        label: match.label || "LOW_SIMILARITY",
        ai_explanation: match.ai_explanation || null,
        alternatives: normalizeAlternatives(match, fallback),
      } satisfies SentenceMatch;
    }),
  } satisfies PageResult));

  let normalizedOverview = safeArray(rawReport.source_overview);
  let normalizedAllSources = safeArray(rawReport.all_sources);

  if (!normalizedOverview.length || !normalizedAllSources.length) {
    const sourceMap = new Map<string, SourceSummary>();

    normalizedPages.forEach((page) => {
      page.matches.forEach((match) => {
        const existing = sourceMap.get(match.source_id);
        if (existing) {
          existing.matched_sentences += 1;
          if (!existing.matched_pages.includes(page.page)) {
            existing.matched_pages.push(page.page);
            existing.matched_pages.sort((a, b) => a - b);
          }
          existing.average_similarity = Number.parseFloat(((existing.average_similarity + match.similarity) / 2).toFixed(2));
          existing.highest_similarity = Math.max(existing.highest_similarity, match.similarity);
          return;
        }

        sourceMap.set(match.source_id, {
          source_id: match.source_id,
          source_number: match.source_number,
          source_color: match.source_color,
          source_file: match.source_file,
          source_dataset: match.source_dataset,
          matched_sentences: 1,
          matched_pages: [page.page],
          contribution_percent: 0,
          average_similarity: match.similarity,
          highest_similarity: match.similarity,
          preview_text: match.source_text,
        });
      });
    });

    const denominator = normalizedPages.reduce((sum, page) => sum + page.total_sentences, 0) || 1;
    const summaries = Array.from(sourceMap.values())
      .sort((left, right) => right.matched_sentences - left.matched_sentences || right.highest_similarity - left.highest_similarity)
      .map((item) => ({
        ...item,
        contribution_percent: Number.parseFloat(((item.matched_sentences / denominator) * 100).toFixed(2)),
      }));

    normalizedOverview = summaries;
    normalizedAllSources = summaries;
  }

  return {
    document_name: rawReport.document_name || "Untitled Document",
    total_pages: rawReport.total_pages || normalizedPages.length,
    total_sentences: rawReport.total_sentences || normalizedPages.reduce((sum, page) => sum + page.total_sentences, 0),
    total_flagged: rawReport.total_flagged || normalizedPages.reduce((sum, page) => sum + page.flagged_sentences, 0),
    overall_plagiarism_percent: rawReport.overall_plagiarism_percent || 0,
    source_overview: normalizedOverview,
    all_sources: normalizedAllSources,
    pages: normalizedPages,
  };
}