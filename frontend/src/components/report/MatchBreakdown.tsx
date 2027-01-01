import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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

// Lightweight fixed-row virtualization (dependency-free). The active row
// expands, but the virtual window only tracks the collapsed row height to
// keep indexing simple. This is sufficient for the snippet list because the
// active row is always scrolled into view anyway.
const VIRTUALIZE_THRESHOLD = 80;
const ROW_HEIGHT_APPROX = 84;
const OVERSCAN = 6;

export default function MatchBreakdown({
  source,
  snippets,
  activeMatchId,
  onSelectMatch,
  onBack,
}: Props) {
  void onBack; // Back is rendered in the parent SourcePane header.

  const sortedSnippets = useMemo(() => {
    return [...snippets].sort(
      (a, b) => a.document_page - b.document_page || b.similarity - a.similarity,
    );
  }, [snippets]);

  const activeIndex = useMemo(() => {
    if (!activeMatchId) return -1;
    return sortedSnippets.findIndex((s) => s.match_id === activeMatchId);
  }, [sortedSnippets, activeMatchId]);

  const [fallbackIndex, setFallbackIndex] = useState(0);
  const currentIndex = activeIndex >= 0 ? activeIndex : Math.min(fallbackIndex, Math.max(0, sortedSnippets.length - 1));

  const selectAt = useCallback(
    (index: number) => {
      if (sortedSnippets.length === 0) return;
      const safe = ((index % sortedSnippets.length) + sortedSnippets.length) % sortedSnippets.length;
      setFallbackIndex(safe);
      onSelectMatch(sortedSnippets[safe]);
    },
    [sortedSnippets, onSelectMatch],
  );

  const handlePrev = () => selectAt(currentIndex - 1);
  const handleNext = () => selectAt(currentIndex + 1);

  // Keyboard nav: ↑/↓ or j/k, Enter to select the focused index.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (sortedSnippets.length === 0) return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        selectAt(currentIndex + 1);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        selectAt(currentIndex - 1);
      } else if (e.key === "Enter") {
        const safeIdx = Math.max(0, Math.min(currentIndex, sortedSnippets.length - 1));
        onSelectMatch(sortedSnippets[safeIdx]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentIndex, sortedSnippets, selectAt, onSelectMatch]);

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

  // Ensure the active row is scrolled into view even when virtualized.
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
      {/* Navigation strip */}
      {sortedSnippets.length > 0 && (
        <div className="shrink-0 px-4 py-2 border-b border-slate-100 dark:border-white/5 flex items-center justify-between bg-slate-50/60 dark:bg-zinc-900/30">
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Match{" "}
            <span className="font-semibold text-slate-700 dark:text-zinc-200">
              {Math.max(0, currentIndex) + 1}
            </span>
            {" of "}
            <span className="font-semibold text-slate-700 dark:text-zinc-200">
              {sortedSnippets.length}
            </span>
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              aria-label="Previous match"
            >
              <ChevronLeft className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-zinc-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              aria-label="Next match"
            >
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            </button>
          </div>
        </div>
      )}

      {/* Snippet list */}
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
                    setFallbackIndex(index);
                    onSelectMatch(snippet);
                  }}
                  className={`w-full text-left border-b border-slate-100 dark:border-white/5 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 focus-visible:ring-inset ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-900/20"
                      : "hover:bg-slate-50 dark:hover:bg-zinc-900/30"
                  }`}
                  style={
                    isActive
                      ? { boxShadow: `inset 3px 0 0 ${source.source_color}` }
                      : undefined
                  }
                >
                  <div className="px-4 py-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[10px] font-medium ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-zinc-500"}`}>
                        Doc p.{snippet.document_page} &rarr; Src p.{snippet.source_page}
                      </span>
                      <span className={`text-xs font-bold tabular-nums ${getSimilarityColorClass(snippet.similarity)}`}>
                        {Math.round(snippet.similarity)}%
                      </span>
                    </div>

                    {isActive ? (
                      <div className="space-y-2 mt-1">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-zinc-500 mb-0.5">
                            Your document
                          </p>
                          <div
                            className="border-l-[3px] pl-2.5 py-1 rounded-r bg-white/70 dark:bg-zinc-950/60"
                            style={{ borderColor: source.source_color }}
                          >
                            <p className="text-xs leading-relaxed text-slate-800 dark:text-zinc-100">
                              &ldquo;{normalizeSnippet(snippet.test_sentence)}&rdquo;
                            </p>
                          </div>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-zinc-500 mb-0.5">
                            Source
                          </p>
                          <div
                            className="border-l-[3px] pl-2.5 py-1 rounded-r bg-slate-50/80 dark:bg-zinc-900/50"
                            style={{ borderColor: source.source_color }}
                          >
                            <p className="text-xs leading-relaxed text-slate-700 dark:text-zinc-200">
                              &ldquo;{normalizeSnippet(snippet.source_text)}&rdquo;
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="border-l-2 pl-2.5 py-0.5"
                        style={{ borderColor: source.source_color }}
                      >
                        <p className="text-xs leading-snug text-slate-600 dark:text-zinc-300 line-clamp-1">
                          &ldquo;{normalizeSnippet(snippet.source_text)}&rdquo;
                        </p>
                      </div>
                    )}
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
