import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, List, Layers } from "lucide-react";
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

type ViewMode = "overview" | "all-sources" | "breakdown";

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

  const activeSources = useMemo(() => {
    return viewMode === "all-sources" ? report.all_sources : report.source_overview;
  }, [viewMode, report]);

  const snippetsBySource = useMemo(() => {
    const map = new Map<string, SentenceMatch[]>();
    for (const page of report.pages) {
      for (const match of page.matches) {
        if (!normalizeSnippet(match.source_text)) continue;
        const list = map.get(match.source_id) ?? [];
        list.push(match);
        map.set(match.source_id, list);
      }
    }
    for (const [, list] of map) {
      const unique = list
        .sort((a, b) => a.source_page - b.source_page || b.similarity - a.similarity)
        .filter((match, index, arr) => {
          const snippet = normalizeSnippet(match.source_text);
          return arr.findIndex((c) => normalizeSnippet(c.source_text) === snippet) === index;
        });
      map.set(list[0].source_id, unique);
    }
    return map;
  }, [report.pages]);

  useEffect(() => {
    if (!selectedSourceId || !listRef.current || viewMode === "breakdown") return;
    const card = listRef.current.querySelector(`[data-source-id="${selectedSourceId}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedSourceId, viewMode]);

  useEffect(() => {
    if (!activeMatch || !listRef.current) return;
    const snippet = listRef.current.querySelector(`[data-match-id="${activeMatch.match_id}"]`);
    snippet?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeMatch]);

  const handleBackToOverview = () => {
    setViewMode("overview");
  };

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
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
              Match Overview
            </h2>
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode("overview")}
                title="Top matches"
                className={`p-1.5 transition-colors ${
                  viewMode === "overview"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
                }`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("all-sources")}
                title="All sources"
                className={`p-1.5 transition-colors ${
                  viewMode === "all-sources"
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
            </div>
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
