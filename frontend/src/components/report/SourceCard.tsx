import type { SourceSummary } from "../../types";

interface Props {
  source: SourceSummary;
  selected: boolean;
  onClick: () => void;
  onViewMatches: () => void;
}

function getSimilarityColor(percent: number): string {
  if (percent >= 70) return "text-red-600 dark:text-red-400";
  if (percent >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-emerald-600 dark:text-emerald-400";
}

function formatWordCount(sentences: number): string {
  const words = sentences * 20;
  if (words >= 1000) return `${(words / 1000).toFixed(1)}k words`;
  return `${words} words`;
}

export default function SourceCard({ source, selected, onClick, onViewMatches }: Props) {
  return (
    <button
      type="button"
      data-source-id={source.source_id}
      onClick={onClick}
      onDoubleClick={(e) => {
        e.preventDefault();
        onViewMatches();
      }}
      className={`w-full text-left transition-colors duration-150 border-b border-slate-100 dark:border-white/5 ${
        selected
          ? "bg-blue-50/60 dark:bg-blue-900/10"
          : "hover:bg-slate-50 dark:hover:bg-zinc-900/40"
      }`}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Colored number */}
        <span
          className="inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-lg text-sm font-bold text-white"
          style={{ backgroundColor: source.source_color }}
        >
          {source.source_number}
        </span>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200 truncate">
            <span className="text-slate-900 dark:text-zinc-100">{source.source_dataset}</span>
            <span className="font-normal text-slate-400 dark:text-zinc-500 ml-1.5">
              {formatWordCount(source.matched_sentences)}
            </span>
          </p>
          <p className="text-[11px] text-slate-400 dark:text-zinc-500 truncate mt-0.5">
            {source.matched_sentences} match{source.matched_sentences !== 1 ? "es" : ""} &middot; p.{source.matched_pages.slice(0, 3).join(", ")}{source.matched_pages.length > 3 ? "..." : ""}
          </p>
          <p className="text-xs text-blue-600 dark:text-blue-400 truncate mt-0.5">
            {source.source_file}
          </p>
        </div>

        {/* Percentage */}
        <span className={`shrink-0 text-lg font-bold tabular-nums ${getSimilarityColor(source.contribution_percent)}`}>
          {Math.round(source.contribution_percent)}%
        </span>
      </div>
    </button>
  );
}
