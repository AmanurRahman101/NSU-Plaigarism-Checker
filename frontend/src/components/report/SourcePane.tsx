import { useEffect, useRef, useState } from "react";
import { BarChart3, FileStack } from "lucide-react";
import type { PlagiarismReport, SourceSummary } from "../../types";

interface Props {
  report: PlagiarismReport;
  selectedSourceId: string | null;
  onSelectSource: (sourceId: string | null) => void;
}

type TabKey = "overview" | "all-sources";

const tabs: Array<{ key: TabKey; label: string; icon: typeof BarChart3 }> = [
  { key: "overview", label: "Match Overview", icon: BarChart3 },
  { key: "all-sources", label: "All Sources", icon: FileStack },
];

function SourceCard({
  source,
  selected,
  onClick,
}: {
  source: SourceSummary;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-source-id={source.source_id}
      className={`w-full text-left border-b transition-all ${selected ? "bg-white dark:bg-zinc-900/70" : "bg-slate-50/80 dark:bg-zinc-950/35 hover:bg-white dark:hover:bg-zinc-900/50"}`}
    >
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_3.25rem] items-start gap-3 px-4 py-4">
        <span className="inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-md text-sm font-bold text-white shadow-sm" style={{ backgroundColor: source.source_color }}>
          {source.source_number}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400 dark:text-zinc-500">{source.source_dataset}</p>
          <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">{source.source_file}</p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">{source.matched_sentences} matches · Pages {source.matched_pages.join(", ")}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400 line-clamp-2">{source.preview_text}</p>
        </div>
        <div className="text-right pt-0.5">
          <p className="text-3xl leading-none font-semibold text-slate-900 dark:text-zinc-100">{Math.round(source.contribution_percent)}%</p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">top match</p>
        </div>
      </div>
    </button>
  );
}

export default function SourcePane({
  report,
  selectedSourceId,
  onSelectSource,
}: Props) {
  const [tab, setTab] = useState<TabKey>("overview");
  const listRef = useRef<HTMLDivElement>(null);

  const activeSources = tab === "overview" ? report.source_overview : report.all_sources;

  // Auto-scroll to the selected source card
  useEffect(() => {
    if (!selectedSourceId || !listRef.current) return;
    const card = listRef.current.querySelector(`[data-source-id="${selectedSourceId}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedSourceId]);

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200/80 dark:border-white/10 bg-[linear-gradient(180deg,#0f4b7f,#0a385d)] text-white space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xl font-semibold">{tab === "overview" ? "Match Overview" : "All Sources"}</p>
            <p className="text-xs text-blue-100/80">Numbered and color-linked to the PDF viewer</p>
          </div>
          {selectedSourceId && (
            <button
              type="button"
              onClick={() => onSelectSource(null)}
              className="text-xs font-medium text-blue-100/80 hover:text-white transition-colors"
            >
              Clear focus
            </button>
          )}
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
          />
        ))}
      </div>
    </div>
  );
}
