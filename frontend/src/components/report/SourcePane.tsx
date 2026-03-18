import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, ChevronDown, ChevronRight, FileStack } from "lucide-react";
import type { PlagiarismReport, SentenceMatch, SourceSummary } from "../../types";

interface Props {
  report: PlagiarismReport;
  activeMatch: SentenceMatch | null;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string | null) => void;
  onSelectMatch: (match: SentenceMatch) => void;
}

type TabKey = "overview" | "all-sources";

const tabs: Array<{ key: TabKey; label: string; icon: typeof BarChart3 }> = [
  { key: "overview", label: "Match Overview", icon: BarChart3 },
  { key: "all-sources", label: "All Sources", icon: FileStack },
];

function normalizeSnippet(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function SourceCard({
  source,
  selected,
  onClick,
  snippets,
  activeMatchId,
  onSelectMatch,
}: {
  source: SourceSummary;
  selected: boolean;
  onClick: () => void;
  snippets: SentenceMatch[];
  activeMatchId: string | null;
  onSelectMatch: (match: SentenceMatch) => void;
}) {
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) {
      setExpandedMatchId(null);
      return;
    }

    if (activeMatchId && snippets.some((snippet) => snippet.match_id === activeMatchId)) {
      setExpandedMatchId(activeMatchId);
    }
  }, [activeMatchId, selected, snippets]);

  return (
<<<<<<< HEAD
    <div className="p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold px-2 py-1 rounded ${labelColors[match.label] ?? "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"}`}
        >
          {match.label.replace(/_/g, " ")}
        </span>
        <span className="text-lg font-bold text-slate-800 dark:text-slate-100">
          {match.similarity}%
        </span>
      </div>

      {/* Source info */}
      <div className="text-xs text-slate-500 dark:text-slate-400">
        Source: <span className="font-medium text-slate-700 dark:text-slate-200">{match.source_file}</span>{" "}
        &middot; Page {match.source_page}
      </div>

      {/* Matched sentence */}
      <div>
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1">
          Your Text
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-200 dark:border-slate-600 leading-relaxed">
          {match.test_sentence}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1">
          Matched Source
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-200 dark:border-slate-600 leading-relaxed">
          {match.source_text}
        </p>
      </div>

      {/* AI explanation */}
      {match.ai_explanation && (
        <div>
          <h4 className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wide mb-1">
            AI Explanation
          </h4>
          <pre className="text-xs text-slate-600 dark:text-slate-300 bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 border border-purple-200 dark:border-purple-800 whitespace-pre-wrap font-sans leading-relaxed">
            {match.ai_explanation}
          </pre>
=======
    <div
      data-source-id={source.source_id}
      className={`w-full text-left border-b transition-all ${selected ? "bg-white dark:bg-zinc-900/70" : "bg-slate-50/80 dark:bg-zinc-950/35 hover:bg-white dark:hover:bg-zinc-900/50"}`}
    >
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left"
      >
        <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] items-start gap-3 px-4 py-4">
          <span className="inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-md text-sm font-bold text-white shadow-sm" style={{ backgroundColor: source.source_color }}>
            {source.source_number}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">{source.source_dataset}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">{source.source_file}</p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">{source.matched_sentences} matches · Pages {source.matched_pages.join(", ")}</p>
          </div>
          <div className="flex items-start justify-end gap-2 pt-0.5">
            <div className="text-right">
              <p className="text-3xl leading-none font-semibold text-slate-900 dark:text-zinc-100">{Math.round(source.contribution_percent)}%</p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">top match</p>
            </div>
            <span className="mt-0.5 text-slate-400 dark:text-zinc-500">
              {selected ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </span>
          </div>
>>>>>>> origin/amanur
        </div>
      </button>

      {selected && snippets.length > 0 ? (
        <div className="px-4 pb-4 pl-[4.75rem] space-y-2.5">
          {snippets.map((snippet) => {
            const isExpanded = expandedMatchId === snippet.match_id;
            return (
              <div
                key={snippet.match_id}
                data-match-id={snippet.match_id}
                className="overflow-hidden rounded-xl border border-slate-200/80 bg-white/80 dark:border-white/10 dark:bg-zinc-950/55"
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedMatchId(snippet.match_id);
                    onSelectMatch(snippet);
                  }}
                  className="flex w-full items-start gap-3 px-3 py-2.5 text-left"
                >
                  <span className="mt-0.5 text-slate-400 dark:text-zinc-500">
                    {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                      Source page {snippet.source_page} · Document page {snippet.document_page}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                      {Math.round(snippet.similarity)}% similarity
                    </p>
                  </div>
                </button>

                {isExpanded ? (
                  <div className="px-3 pb-3 pl-10">
                    <div className="border-l-2 pl-3" style={{ borderColor: source.source_color }}>
                      <p className="text-[12px] leading-relaxed text-slate-600 dark:text-zinc-300">
                        "{normalizeSnippet(snippet.source_text)}"
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default function SourcePane({
  report,
  activeMatch,
  selectedSourceId,
  onSelectSource,
  onSelectMatch,
}: Props) {
  const [tab, setTab] = useState<TabKey>("overview");
  const listRef = useRef<HTMLDivElement>(null);

  const activeSources = tab === "overview" ? report.source_overview : report.all_sources;

  const snippetsBySource = useMemo(() => {
    const map = new Map<string, SentenceMatch[]>();
    for (const page of report.pages) {
      for (const match of page.matches) {
        if (!normalizeSnippet(match.source_text)) {
          continue;
        }
        const list = map.get(match.source_id) ?? [];
        list.push(match);
        map.set(match.source_id, list);
      }
    }
    for (const [id, list] of map) {
      const uniqueBySourceText = list
        .sort((a, b) => a.source_page - b.source_page || a.document_page - b.document_page || b.similarity - a.similarity)
        .filter((match, index, matches) => {
          const snippet = normalizeSnippet(match.source_text);
          return matches.findIndex((candidate) => normalizeSnippet(candidate.source_text) === snippet) === index;
        });
      map.set(id, uniqueBySourceText);
    }
    return map;
  }, [report.pages]);

  useEffect(() => {
    if (activeMatch) {
      setTab("overview");
    }
  }, [activeMatch]);

  // Auto-scroll to the selected source card
  useEffect(() => {
    if (!selectedSourceId || !listRef.current) return;
    const card = listRef.current.querySelector(`[data-source-id="${selectedSourceId}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedSourceId]);

  useEffect(() => {
    if (!activeMatch || !listRef.current) return;
    const snippet = listRef.current.querySelector(`[data-match-id="${activeMatch.match_id}"]`);
    snippet?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeMatch]);

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200/80 dark:border-white/10 bg-[linear-gradient(180deg,#0f4b7f,#0a385d)] text-white space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xl font-semibold">{tab === "overview" ? "Match Overview" : "All Sources"}</p>
            <p className="text-xs text-blue-100/80">Numbered and color-linked to the PDF viewer</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${active ? "bg-white text-slate-900 shadow-sm" : "bg-white/10 text-blue-50 hover:bg-white/15 border border-white/10"}`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto bg-[linear-gradient(180deg,rgba(245,247,250,0.96),rgba(230,235,240,0.96))] dark:bg-[linear-gradient(180deg,rgba(27,30,35,0.98),rgba(18,20,24,0.98))]">
        {activeSources.map((source) => (
          <SourceCard
            key={source.source_id}
            source={source}
            selected={selectedSourceId === source.source_id}
            onClick={() => onSelectSource(source.source_id === selectedSourceId ? null : source.source_id)}
            snippets={snippetsBySource.get(source.source_id) ?? []}
            activeMatchId={selectedSourceId === source.source_id ? activeMatch?.match_id ?? null : null}
            onSelectMatch={onSelectMatch}
          />
        ))}
      </div>
    </div>
  );
}
