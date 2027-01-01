import { Check, ChevronRight } from "lucide-react";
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

const MAX_PAGE_CHIPS = 6;

export default function SourceCard({ source, selected, onClick, onViewMatches }: Props) {
  const pageChips = source.matched_pages.slice(0, MAX_PAGE_CHIPS);
  const remainingPages = source.matched_pages.length - pageChips.length;

  return (
    <div
      data-source-id={source.source_id}
      className={`relative border-b border-slate-100 dark:border-white/5 transition-all duration-150 ${
        selected
          ? "bg-blue-50/70 dark:bg-blue-900/15 shadow-[inset_0_0_0_1px_rgba(59,130,246,0.25)]"
          : "bg-transparent hover:bg-slate-50 dark:hover:bg-zinc-900/40"
      }`}
      style={
        selected
          ? { borderLeft: `3px solid ${source.source_color}` }
          : { borderLeft: "3px solid transparent" }
      }
    >
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={`${selected ? "Deselect" : "Select"} source ${source.source_number}: ${source.source_file}`}
        className="w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-sm"
      >
        <div className="flex items-start gap-3 px-4 pt-3">
          <span
            className="inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-lg text-sm font-bold text-white"
            style={{ backgroundColor: source.source_color }}
            aria-hidden
          >
            {source.source_number}
          </span>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {source.source_dataset}
              </p>
              <span className="text-[10px] text-slate-400 dark:text-zinc-500 shrink-0">
                {formatWordCount(source.matched_sentences)}
              </span>
            </div>
            <p className="text-[11px] text-blue-600 dark:text-blue-400 truncate mt-0.5">
              {source.source_file}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
              {source.matched_sentences} match{source.matched_sentences !== 1 ? "es" : ""}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <span className={`text-lg font-bold tabular-nums leading-none ${getSimilarityColor(source.contribution_percent)}`}>
              {Math.round(source.contribution_percent)}%
            </span>
            {selected ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wide text-white"
                style={{ backgroundColor: source.source_color }}
              >
                <Check className="w-2.5 h-2.5" />
                Selected
              </span>
            ) : null}
          </div>
        </div>
      </button>

      {/* Matched-pages chip row */}
      {pageChips.length > 0 ? (
        <div className="px-4 pt-2 pb-0 flex flex-wrap gap-1">
          {pageChips.map((pageNum) => (
            <span
              key={pageNum}
              className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300"
            >
              p.{pageNum}
            </span>
          ))}
          {remainingPages > 0 ? (
            <span className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">
              +{remainingPages} more
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Explicit View matches action */}
      <div className="px-4 pt-2 pb-3 flex justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onViewMatches();
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/25 hover:bg-blue-100 dark:hover:bg-blue-900/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition-colors"
        >
          View matches
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
