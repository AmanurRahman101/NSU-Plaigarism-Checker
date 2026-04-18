import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import SourceCard from "./SourceCard";
import MatchBreakdown from "./MatchBreakdown";

interface Props {
  report: PlagiarismReport;
  activeMatch: SentenceMatch | null;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string | null) => void;
  onSelectMatch: (match: SentenceMatch) => void;
}

type ViewMode = "overview" | "breakdown";

function normalizeSnippet(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export default function SourcePane({
  report,
  activeMatch,
  selectedSourceId,
  onSelectSource,
  onSelectMatch,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("overview");

  const activeSources = report.source_overview;

  const snippetsBySource = useMemo(() => {
    // Single-pass bucket, then O(n log n) sort + O(n) dedup per source using a
    // Set keyed by the normalized snippet text. The previous implementation
    // used `Array.prototype.findIndex` inside a `.filter`, which was O(n²)
    // per source and became the dominant cost on reports with thousands of
    // matches mapping to the same source.
    const buckets = new Map<string, SentenceMatch[]>();
    for (const page of report.pages) {
      for (const match of page.matches) {
        if (!normalizeSnippet(match.source_text)) continue;
        const list = buckets.get(match.source_id);
        if (list) {
          list.push(match);
        } else {
          buckets.set(match.source_id, [match]);
        }
      }
    }

    const result = new Map<string, SentenceMatch[]>();
    for (const [sourceId, list] of buckets) {
      list.sort(
        (a, b) => a.source_page - b.source_page || b.similarity - a.similarity,
      );
      const seen = new Set<string>();
      const unique: SentenceMatch[] = [];
      for (const match of list) {
        const key = normalizeSnippet(match.source_text);
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(match);
      }
      result.set(sourceId, unique);
    }
    return result;
  }, [report.pages]);

  // Auto-switch to breakdown when a match is selected from the PDF
  useEffect(() => {
    if (!activeMatch || !selectedSourceId) return;
    if (viewMode !== "breakdown") {
      setViewMode("breakdown");
    }
  }, [activeMatch, selectedSourceId]);

  // Scroll the source card into view when selected (overview modes)
  useEffect(() => {
    if (!selectedSourceId || !listRef.current || viewMode === "breakdown") return;
    const card = listRef.current.querySelector(`[data-source-id="${selectedSourceId}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedSourceId, viewMode]);

  // Scroll the matching snippet into view inside breakdown
  useEffect(() => {
    if (!activeMatch || !listRef.current) return;
    // Small delay so the breakdown DOM has rendered after a view switch
    const timer = setTimeout(() => {
      const snippet = listRef.current?.querySelector(`[data-match-id="${activeMatch.match_id}"]`);
      snippet?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
    return () => clearTimeout(timer);
  }, [activeMatch, viewMode]);

  const handleBackToOverview = useCallback(() => {
    setViewMode("overview");
    // Clear source selection so PdfDocumentPane shows all pages again (not only pages with that source).
    onSelectSource(null);
  }, [onSelectSource]);

  useEffect(() => {
    if (viewMode !== "breakdown") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Backspace" && e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      e.preventDefault();
      handleBackToOverview();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, handleBackToOverview]);

  const selectedSource = useMemo(() => {
    if (!selectedSourceId) return null;
    return (
      report.source_overview.find((s) => s.source_id === selectedSourceId) ||
      report.all_sources.find((s) => s.source_id === selectedSourceId) ||
      null
    );
  }, [selectedSourceId, report]);

  const isBreakdown = viewMode === "breakdown" && selectedSource;

  return (
    <div className="h-full flex flex-col min-h-0 bg-white dark:bg-zinc-950">
      {/* ── Header ── */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-white/10">
        {isBreakdown ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBackToOverview}
              className="p-1.5 -ml-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
            </button>
            <span
              className="inline-flex items-center justify-center shrink-0 w-6 h-6 rounded text-[11px] font-bold text-white"
              style={{ backgroundColor: selectedSource.source_color }}
            >
              {selectedSource.source_number}
            </span>
            <span className="text-sm font-medium text-slate-800 dark:text-zinc-200 truncate">
              {selectedSource.source_file}
            </span>
          </div>
        ) : (
          <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
            Match Overview
          </h2>
        )}
      </div>

      {/* ── Content ── */}
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto">
        {isBreakdown ? (
          <MatchBreakdown
            source={selectedSource}
            snippets={snippetsBySource.get(selectedSource.source_id) ?? []}
            activeMatchId={activeMatch?.match_id ?? null}
            onSelectMatch={onSelectMatch}
            onBack={handleBackToOverview}
          />
        ) : (
          <div>
            {activeSources.length === 0 ? (
              <div className="text-center py-16 px-4">
                <p className="text-sm text-slate-400 dark:text-zinc-500">No matches found</p>
              </div>
            ) : (
              activeSources.map((source) => (
                <SourceCard
                  key={source.source_id}
                  source={source}
                  selected={selectedSourceId === source.source_id}
                  onClick={() =>
                    onSelectSource(
                      selectedSourceId === source.source_id ? null : source.source_id,
                    )
                  }
                  onViewMatches={() => {
                    onSelectSource(source.source_id);
                    setViewMode("breakdown");
                  }}
                />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
