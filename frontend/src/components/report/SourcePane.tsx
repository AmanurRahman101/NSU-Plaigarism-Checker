import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, X } from "lucide-react";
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

function getSimilarityColor(percent: number): string {
  if (percent >= 70) return "text-red-600 dark:text-red-400";
  if (percent >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-emerald-600 dark:text-emerald-400";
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
    // Single-pass bucket + Set-keyed dedup. Preserved from the earlier perf pass.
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

  // Auto-switch to breakdown when a match is selected from the PDF.
  useEffect(() => {
    if (!activeMatch || !selectedSourceId) return;
    if (viewMode !== "breakdown") {
      setViewMode("breakdown");
    }
  }, [activeMatch, selectedSourceId, viewMode]);

  // Scroll the source card into view when selected (overview mode only).
  useEffect(() => {
    if (!selectedSourceId || !listRef.current || viewMode === "breakdown") return;
    const card = listRef.current.querySelector(`[data-source-id="${selectedSourceId}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedSourceId, viewMode]);

  const handleBackToOverview = useCallback(() => {
    setViewMode("overview");
    onSelectSource(null);
  }, [onSelectSource]);

  // Global Backspace/Escape to leave breakdown.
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
      <div className="shrink-0 border-b border-slate-200 dark:border-white/10">
        {isBreakdown ? (
          <div className="px-4 py-3 space-y-2">
            <button
              type="button"
              onClick={handleBackToOverview}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to all sources
            </button>

            <div className="flex items-start gap-2.5">
              <span
                className="inline-flex items-center justify-center shrink-0 w-7 h-7 rounded-md text-xs font-bold text-white mt-0.5"
                style={{ backgroundColor: selectedSource.source_color }}
                aria-hidden
              >
                {selectedSource.source_number}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {selectedSource.source_dataset}
                </p>
                <p className="text-[11px] text-blue-600 dark:text-blue-400 truncate">
                  {selectedSource.source_file}
                </p>
              </div>
              <span className={`shrink-0 text-base font-bold tabular-nums leading-tight ${getSimilarityColor(selectedSource.contribution_percent)}`}>
                {Math.round(selectedSource.contribution_percent)}%
              </span>
            </div>
          </div>
        ) : (
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
              Match Overview
            </h2>
            {selectedSourceId ? (
              <button
                type="button"
                onClick={() => onSelectSource(null)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded"
                aria-label="Clear source selection"
              >
                <X className="w-3 h-3" />
                Clear selection
              </button>
            ) : null}
          </div>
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
