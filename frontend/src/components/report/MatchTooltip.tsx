import { useEffect, useRef } from "react";
import { X, ArrowRightLeft } from "lucide-react";
import type { SentenceMatch } from "../../types";

interface Props {
  match: SentenceMatch;
  position: { x: number; y: number };
  onClose: () => void;
  onViewFullSource: () => void;
}

function normalizeSnippet(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export default function MatchTooltip({ match, position, onClose, onViewFullSource }: Props) {
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Adjust position to keep tooltip on screen
  const adjustedPos = useRef(position);
  if (tooltipRef.current) {
    const rect = tooltipRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let x = position.x;
    let y = position.y - 20; // Position above the click by default

    // Keep within viewport
    if (x + rect.width > viewportWidth - 16) {
      x = viewportWidth - rect.width - 16;
    }
    if (x < 16) {
      x = 16;
    }
    if (y + rect.height > viewportHeight - 16) {
      y = viewportHeight - rect.height - 16;
    }
    if (y < 16) {
      y = position.y + 20; // Show below if not enough space above
    }

    adjustedPos.current = { x, y };
  }

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  const x = adjustedPos.current.x;
  const y = adjustedPos.current.y;

  return (
    <div
      ref={tooltipRef}
      className="fixed z-50 w-80 glass rounded-2xl shadow-2xl border border-white/20 dark:border-white/10 overflow-hidden"
      style={{ left: x, top: y }}
    >
      {/* Header with colored accent */}
      <div
        className="px-4 py-3 flex items-center justify-between"
        style={{ backgroundColor: `${match.source_color}20` }}
      >
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold text-white"
            style={{ backgroundColor: match.source_color }}
          >
            {match.source_number}
          </span>
          <span className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate max-w-[180px]">
            {match.source_file}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4 text-slate-500" />
        </button>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Similarity Badge */}
        <div className="flex items-center gap-3">
          <span
            className="px-3 py-1 rounded-full text-sm font-bold text-white"
            style={{ backgroundColor: match.source_color }}
          >
            {Math.round(match.similarity)}%
          </span>
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Similarity on page {match.document_page}
          </span>
        </div>

        {/* Source Preview */}
        <div
          className="border-l-2 pl-3 py-2"
          style={{ borderColor: match.source_color }}
        >
          <p className="text-xs text-slate-400 dark:text-zinc-500 mb-1">Matched text from source:</p>
          <p className="text-sm text-slate-700 dark:text-zinc-200 line-clamp-4">
            &ldquo;{normalizeSnippet(match.source_text)}&rdquo;
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={onViewFullSource}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white text-sm font-medium hover:from-blue-700 hover:to-blue-800 transition-all"
          >
            <ArrowRightLeft className="w-4 h-4" />
            Full Source View
          </button>
        </div>
      </div>

      {/* Arrow pointer */}
      <div
        className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 glass border-r border-b border-white/20 dark:border-white/10"
        style={{ backgroundColor: "inherit" }}
      />
    </div>
  );
}
