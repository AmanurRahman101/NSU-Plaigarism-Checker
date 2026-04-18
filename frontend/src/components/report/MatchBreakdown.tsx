import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import type { SourceSummary, SentenceMatch } from "../../types";

interface Props {
  source: SourceSummary;
  snippets: SentenceMatch[];
  activeMatchId: string | null;
  onSelectMatch: (match: SentenceMatch) => void;
  onBack: () => void;
}

function normalizeSnippet(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function getSimilarityColorClass(percent: number): string {
  if (percent >= 70) return "text-red-600 dark:text-red-400";
  if (percent >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-emerald-600 dark:text-emerald-400";
}

// ── Lightweight virtualization ───────────────────────────────────
// Fixed row-height approximation keeps things cheap and dependency-free.
// The active row slightly expands (line-clamp-none), which can cause minor
// visual jitter, but the list remains usable for 10k+ snippets.
const VIRTUALIZE_THRESHOLD = 80;
const ROW_HEIGHT_APPROX = 96;
const OVERSCAN = 6;

export default function MatchBreakdown({
  source,
  snippets,
  activeMatchId,
  onSelectMatch,
  onBack,
}: Props) {
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

  void onBack;

  const sortedSnippets = useMemo(() => {
    return [...snippets].sort(
      (a, b) => a.document_page - b.document_page || b.similarity - a.similarity,
    );
  }, [snippets]);

  const handlePrev = () => {
    const newIndex = currentMatchIndex > 0 ? currentMatchIndex - 1 : sortedSnippets.length - 1;
    setCurrentMatchIndex(newIndex);
    onSelectMatch(sortedSnippets[newIndex]);
  };

  const handleNext = () => {
    const newIndex = currentMatchIndex < sortedSnippets.length - 1 ? currentMatchIndex + 1 : 0;
    setCurrentMatchIndex(newIndex);
    onSelectMatch(sortedSnippets[newIndex]);
  };

  const activeMatch = activeMatchId
    ? sortedSnippets.find((s) => s.match_id === activeMatchId)
    : null;

  const currentDisplayIndex = activeMatch
    ? sortedSnippets.findIndex((s) => s.match_id === activeMatch.match_id)
    : currentMatchIndex;

  // ── Virtual list state ───────────────────────────────────────
  const scrollerRef = useRef<HTMLDivElement>(null);
  const shouldVirtualize = sortedSnippets.length > VIRTUALIZE_THRESHOLD;
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !shouldVirtualize) return;

    setViewportHeight(el.clientHeight);
    setScrollTop(el.scrollTop);

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setScrollTop(el.scrollTop);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });

    const ro = new ResizeObserver(() => setViewportHeight(el.clientHeight));
    ro.observe(el);

    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [shouldVirtualize]);

  const { startIndex, endIndex, topPad, bottomPad } = useMemo(() => {
    if (!shouldVirtualize) {
      return {
        startIndex: 0,
        endIndex: sortedSnippets.length,
        topPad: 0,
        bottomPad: 0,
      };
    }
    const start = Math.max(
      0,
      Math.floor(scrollTop / ROW_HEIGHT_APPROX) - OVERSCAN,
    );
    const end = Math.min(
      sortedSnippets.length,
      Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT_APPROX) + OVERSCAN,
    );
    return {
      startIndex: start,
      endIndex: end,
      topPad: start * ROW_HEIGHT_APPROX,
      bottomPad: Math.max(0, (sortedSnippets.length - end) * ROW_HEIGHT_APPROX),
    };
  }, [scrollTop, viewportHeight, sortedSnippets.length, shouldVirtualize]);

  // Scroll the active snippet into view. When virtualized, we must adjust
  // scrollTop directly because the row may not be in the DOM for scrollIntoView.
  useLayoutEffect(() => {
    if (!activeMatchId) return;
    const idx = sortedSnippets.findIndex((s) => s.match_id === activeMatchId);
    if (idx < 0) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;

    if (shouldVirtualize) {
      const targetTop = idx * ROW_HEIGHT_APPROX - scroller.clientHeight * 0.3;
      scroller.scrollTo({
        top: Math.max(0, targetTop),
        behavior: "smooth",
      });
    } else {
      const el = scroller.querySelector(`[data-match-id="${activeMatchId}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeMatchId, sortedSnippets, shouldVirtualize]);

  const visibleSnippets = shouldVirtualize
    ? sortedSnippets.slice(startIndex, endIndex)
    : sortedSnippets;

  return (
    <div className="h-full flex flex-col min-h-0">
      {/* Source summary bar */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-100 dark:border-white/5 flex items-center gap-3">
        <span
          className="inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-lg text-sm font-bold text-white"
          style={{ backgroundColor: source.source_color }}
        >
          {source.source_number}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate">
            {source.source_dataset}
          </p>
          <p className="text-[11px] text-blue-600 dark:text-blue-400 truncate">
            {source.source_file}
          </p>
        </div>
        <span className={`shrink-0 text-xl font-bold tabular-nums ${getSimilarityColorClass(source.contribution_percent)}`}>
          {Math.round(source.contribution_percent)}%
        </span>
      </div>

      {/* Navigation strip */}
      {sortedSnippets.length > 0 && (
        <div className="shrink-0 px-4 py-2 border-b border-slate-100 dark:border-white/5 flex items-center justify-between bg-slate-50/60 dark:bg-zinc-900/30">
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            <span className="font-semibold text-slate-700 dark:text-zinc-200">{currentDisplayIndex + 1}</span>
            {" / "}
            <span className="font-semibold text-slate-700 dark:text-zinc-200">{sortedSnippets.length}</span>
            {" matches"}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            </button>
          </div>
        </div>
      )}

      {/* Snippet list (virtualized when list is large) */}
      <div ref={scrollerRef} className="flex-1 min-h-0 overflow-y-auto">
        {sortedSnippets.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-zinc-500">
            <FileText className="w-6 h-6 mx-auto mb-2 opacity-50" />
            <p className="text-xs">No matching text found</p>
          </div>
        ) : (
          <>
            {shouldVirtualize && topPad > 0 ? (
              <div style={{ height: topPad }} aria-hidden />
            ) : null}
            {visibleSnippets.map((snippet, localIndex) => {
              const index = shouldVirtualize ? startIndex + localIndex : localIndex;
              const isActive = snippet.match_id === activeMatchId;

              return (
                <button
                  key={snippet.match_id}
                  type="button"
                  data-match-id={snippet.match_id}
                  onClick={() => {
                    setCurrentMatchIndex(index);
                    onSelectMatch(snippet);
                  }}
                  className={`w-full text-left border-b border-slate-100 dark:border-white/5 transition-all duration-200 ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-400/50 dark:ring-blue-500/30 ring-inset"
                      : "hover:bg-slate-50 dark:hover:bg-zinc-900/30"
                  }`}
                >
                  <div className="px-4 py-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[10px] ${isActive ? "text-blue-500 dark:text-blue-400 font-medium" : "text-slate-400 dark:text-zinc-500"}`}>
                        p.{snippet.document_page} &rarr; p.{snippet.source_page}
                      </span>
                      <span className={`text-xs font-bold tabular-nums ${getSimilarityColorClass(snippet.similarity)}`}>
                        {Math.round(snippet.similarity)}%
                      </span>
                    </div>

                    <div
                      className={`border-l-2 pl-3 py-0.5 transition-all ${isActive ? "border-l-[3px]" : ""}`}
                      style={{ borderColor: source.source_color }}
                    >
                      <p className={`text-xs leading-relaxed ${isActive ? "text-slate-800 dark:text-zinc-100 line-clamp-none" : "text-slate-600 dark:text-zinc-300 line-clamp-3"}`}>
                        &ldquo;{normalizeSnippet(snippet.source_text)}&rdquo;
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
            {shouldVirtualize && bottomPad > 0 ? (
              <div style={{ height: bottomPad }} aria-hidden />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
