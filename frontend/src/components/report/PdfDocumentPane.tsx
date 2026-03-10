import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Document, Page, pdfjs } from "react-pdf";
import { FileText, LoaderCircle, ScanSearch } from "lucide-react";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PageResult, SentenceMatch } from "../../types";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface Props {
  pdfUrl: string;
  pages: PageResult[];
  activeMatch: SentenceMatch | null;
  selectedSourceId: string | null;
  onSelectMatch: (match: SentenceMatch) => void;
}

interface HighlightRect {
  matchId: string;
  sourceId: string;
  sourceNumber: number;
  sourceColor: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

interface BadgePosition {
  matchId: string;
  sourceNumber: number;
  sourceColor: string;
  top: number;
  left: number;
}

interface PageSurfaceMetrics {
  width: number;
  height: number;
}

function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201A\u201B\u0060]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip all punctuation and collapse spaces for fuzzy comparison. */
function toFuzzyKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Find the start index of `needle` inside `haystack` using multiple
 * strategies so that minor text-extraction differences between PyPDFLoader
 * and PDF.js don't prevent highlighting.
 *
 * Returns the character offset into the ORIGINAL (non-fuzzy) haystack, or -1.
 */
function fuzzyIndexOf(
  haystackLower: string,
  haystackFuzzy: string,
  needleLower: string,
  needleFuzzy: string,
  cursor: number,
  cursorFuzzy: number,
): { start: number; end: number } | null {
  // Strategy 1: exact match (forward from cursor)
  let idx = haystackLower.indexOf(needleLower, cursor);
  if (idx >= 0) return { start: idx, end: idx + needleLower.length };

  // Strategy 2: exact match (from beginning — cursor may have overshot)
  idx = haystackLower.indexOf(needleLower);
  if (idx >= 0) return { start: idx, end: idx + needleLower.length };

  // Strategy 3: fuzzy match (punctuation-stripped) forward from fuzzy cursor
  if (needleFuzzy.length >= 8) {
    let fIdx = haystackFuzzy.indexOf(needleFuzzy, cursorFuzzy);
    if (fIdx < 0) fIdx = haystackFuzzy.indexOf(needleFuzzy);
    if (fIdx >= 0) {
      // Map fuzzy position back to original haystack position.
      // Walk the original string to find the character that corresponds to fIdx
      // in the fuzzy version.
      const origStart = mapFuzzyToOrig(haystackLower, fIdx);
      const origEnd = mapFuzzyToOrig(haystackLower, fIdx + needleFuzzy.length);
      if (origStart >= 0) return { start: origStart, end: origEnd };
    }
  }

  // Strategy 4: prefix match (first 60% of words)
  if (needleLower.length > 20) {
    const prefixLen = Math.max(15, Math.floor(needleLower.length * 0.6));
    const prefix = needleLower.substring(0, prefixLen);
    idx = haystackLower.indexOf(prefix, cursor);
    if (idx < 0) idx = haystackLower.indexOf(prefix);
    if (idx >= 0) return { start: idx, end: idx + needleLower.length };
  }

  // Strategy 5: suffix match (last 60% of the sentence)
  if (needleLower.length > 20) {
    const suffixStart = Math.floor(needleLower.length * 0.4);
    const suffix = needleLower.substring(suffixStart);
    idx = haystackLower.indexOf(suffix, cursor);
    if (idx < 0) idx = haystackLower.indexOf(suffix);
    if (idx >= 0) {
      const start = idx - suffixStart;
      return { start: Math.max(0, start), end: Math.max(0, start) + needleLower.length };
    }
  }

  // Strategy 6: find a long-enough interior chunk (middle 50%)
  if (needleLower.length > 30) {
    const quarter = Math.floor(needleLower.length * 0.25);
    const middle = needleLower.substring(quarter, needleLower.length - quarter);
    if (middle.length >= 12) {
      idx = haystackLower.indexOf(middle, cursor);
      if (idx < 0) idx = haystackLower.indexOf(middle);
      if (idx >= 0) {
        const start = idx - quarter;
        return { start: Math.max(0, start), end: Math.max(0, start) + needleLower.length };
      }
    }
  }

  return null;
}

/**
 * Map a character position in the fuzzy (punctuation-stripped) string back to
 * the corresponding position in the original lowercased string.
 */
function mapFuzzyToOrig(original: string, fuzzyPos: number): number {
  let fi = 0;
  for (let oi = 0; oi < original.length; oi++) {
    // Check if this original char survives the fuzzy transform
    const ch = original[oi];
    const survives = /[a-z0-9\s]/.test(ch);
    if (survives) {
      if (fi === fuzzyPos) return oi;
      fi++;
    }
  }
  return original.length;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const normalized = clean.length === 3
    ? clean.split("").map((char) => char + char).join("")
    : clean;

  const red = Number.parseInt(normalized.slice(0, 2), 16);
  const green = Number.parseInt(normalized.slice(2, 4), 16);
  const blue = Number.parseInt(normalized.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function PageHighlights({
  page,
  activeMatch,
  selectedSourceId,
  onSelectMatch,
  width,
}: {
  page: PageResult;
  activeMatch: SentenceMatch | null;
  selectedSourceId: string | null;
  onSelectMatch: (match: SentenceMatch) => void;
  width: number;
}) {
  const pageShellRef = useRef<HTMLDivElement | null>(null);
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([]);
  const [badges, setBadges] = useState<BadgePosition[]>([]);
  const [surfaceMetrics, setSurfaceMetrics] = useState<PageSurfaceMetrics>({ width, height: width * 1.414 });

  // Store page data in a ref so the callback doesn't depend on the object reference
  const pageRef = useRef(page);
  pageRef.current = page;

  const computeOverlayRects = useCallback(() => {
    const pageShell = pageShellRef.current;
    if (!pageShell) return;

    const textLayer = pageShell.querySelector(".react-pdf__Page__textContent");
    const pageSurface = pageShell.querySelector(".react-pdf__Page");
    if (!(textLayer instanceof HTMLElement) || !(pageSurface instanceof HTMLElement)) {
      setHighlightRects([]);
      setBadges([]);
      return;
    }

    setSurfaceMetrics({
      width: pageSurface.offsetWidth,
      height: pageSurface.offsetHeight,
    });

    const pageRect = pageSurface.getBoundingClientRect();
    const currentPage = pageRef.current;

    // Only pick leaf <span> elements (skip markedContent wrappers & endOfContent marker)
    const allSpans = Array.from(textLayer.querySelectorAll("span"));
    const spans = allSpans.filter(
      (s): s is HTMLSpanElement =>
        s instanceof HTMLSpanElement &&
        !s.querySelector("span") &&
        !s.classList.contains("endOfContent"),
    );

    // Build concatenated page text with SPACES between spans
    let normalizedText = "";
    const segments: Array<{ span: HTMLSpanElement; start: number; end: number }> = [];
    for (const span of spans) {
      const content = normalizeText(span.textContent ?? "");
      if (!content) {
        segments.push({ span, start: normalizedText.length, end: normalizedText.length });
        continue;
      }
      if (normalizedText.length > 0) {
        normalizedText += " ";
      }
      const start = normalizedText.length;
      normalizedText += content;
      segments.push({ span, start, end: normalizedText.length });
    }

    const normalizedLower = normalizedText.toLowerCase();
    const normalizedFuzzy = toFuzzyKey(normalizedText);

    const rects: HighlightRect[] = [];
    const nextBadges: BadgePosition[] = [];
    let searchCursor = 0;
    let searchCursorFuzzy = 0;

    currentPage.matches.forEach((match) => {
      const target = normalizeText(match.test_sentence);
      if (!target) return;

      const targetLower = target.toLowerCase();
      const targetFuzzy = toFuzzyKey(target);

      const found = fuzzyIndexOf(
        normalizedLower,
        normalizedFuzzy,
        targetLower,
        targetFuzzy,
        searchCursor,
        searchCursorFuzzy,
      );

      if (!found) return;

      const matchStart = found.start;
      const matchEnd = Math.min(found.end, normalizedText.length);

      // Only move cursors forward (don't let a backward match regress the cursor)
      if (matchEnd > searchCursor) {
        searchCursor = matchEnd;
        // Approximate fuzzy cursor: count non-punctuation chars up to matchEnd
        searchCursorFuzzy = toFuzzyKey(normalizedText.substring(0, matchEnd)).length;
      }

      const related = segments.filter(
        (seg) => seg.end > matchStart && seg.start < matchEnd,
      );
      if (!related.length) return;

      let firstSpanRect: DOMRect | null = null;
      for (const { span } of related) {
        const sr = span.getBoundingClientRect();
        if (sr.width === 0 || sr.height === 0) continue;
        if (!firstSpanRect) firstSpanRect = sr;

        rects.push({
          matchId: match.match_id,
          sourceId: match.source_id,
          sourceNumber: match.source_number,
          sourceColor: match.source_color,
          top: sr.top - pageRect.top,
          left: sr.left - pageRect.left,
          width: sr.width,
          height: sr.height,
        });
      }

      if (firstSpanRect) {
        nextBadges.push({
          matchId: match.match_id,
          sourceNumber: match.source_number,
          sourceColor: match.source_color,
          top: firstSpanRect.top - pageRect.top,
          left: Math.max(firstSpanRect.left - pageRect.left - 26, 6),
        });
      }
    });

    setHighlightRects(rects);
    setBadges(nextBadges);
  }, []); // reads from refs — no deps needed

  // Triggered by react-pdf when the text layer finishes rendering.
  // Double-rAF ensures layout is flushed before reading getBoundingClientRect.
  const handleTextLayerSuccess = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        computeOverlayRects();
      });
    });
  }, [computeOverlayRects]);

  return (
    <motion.section
      className="overflow-hidden"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="px-4 sm:px-5 py-2.5 flex items-center gap-3 bg-white/75 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-white/10 rounded-t-[1.3rem]">
        <div className="inline-flex items-center justify-center min-w-8 h-8 rounded-lg bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold px-2">
          P{page.page}
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
          <span className="font-semibold text-slate-900 dark:text-zinc-100">{page.flagged_sentences}</span> flagged passages on this page
        </p>
      </div>

      <div className="rounded-b-[1.3rem] border-x border-b border-slate-200/80 dark:border-white/10 bg-[#d6d9de] dark:bg-[#111317] px-3 py-4 sm:px-5 sm:py-5">
        <div ref={pageShellRef} className="relative report-pdf-shell mx-auto" style={{ width: surfaceMetrics.width }}>
          <Page
            pageNumber={page.page}
            width={width}
            className="report-pdf-page"
            renderAnnotationLayer={false}
            renderTextLayer
            onRenderTextLayerSuccess={handleTextLayerSuccess}
            loading={<div className="min-h-[480px] rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-500 dark:text-zinc-400"><LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Rendering page...</div>}
          />

          {/* Highlight overlay layer — positioned divs over the canvas */}
          <div className="pointer-events-none absolute inset-0" style={{ zIndex: 3 }}>
            {highlightRects.map((rect, i) => {
              const isFocused = selectedSourceId ? rect.sourceId === selectedSourceId : true;
              const isActive = activeMatch?.match_id === rect.matchId;
              return (
                <div
                  key={`hl-${rect.matchId}-${i}`}
                  className="absolute pointer-events-auto cursor-pointer"
                  style={{
                    top: rect.top,
                    left: rect.left,
                    width: rect.width,
                    height: rect.height,
                    backgroundColor: hexToRgba(rect.sourceColor, isFocused ? 0.35 : 0.08),
                    boxShadow: `inset 0 -2.5px 0 ${rect.sourceColor}`,
                    borderRadius: "1px",
                    opacity: isFocused ? 1 : 0.22,
                    transition: "opacity 0.15s ease, background-color 0.15s ease",
                    outline: isActive ? "2px solid rgba(15, 23, 42, 0.35)" : "none",
                    outlineOffset: isActive ? "1px" : undefined,
                  }}
                  onClick={() => {
                    const match = page.matches.find((m) => m.match_id === rect.matchId);
                    if (match) onSelectMatch(match);
                  }}
                />
              );
            })}
          </div>

          {/* Source number badges */}
          <div className="pointer-events-none absolute inset-0" style={{ zIndex: 4 }}>
            {badges.map((badge) => (
              <button
                key={badge.matchId}
                type="button"
                className="pointer-events-auto absolute inline-flex items-center justify-center min-w-6 h-6 px-1 rounded-md text-[11px] font-bold text-white shadow-[0_8px_20px_rgba(15,23,42,0.22)] border border-white/30"
                style={{ top: Math.max(badge.top - 4, 8), left: Math.max(badge.left - 10, 8), backgroundColor: badge.sourceColor }}
                onClick={() => {
                  const match = page.matches.find((item) => item.match_id === badge.matchId);
                  if (match) onSelectMatch(match);
                }}
              >
                {badge.sourceNumber}
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.section>
  );
}

export default function PdfDocumentPane({
  pdfUrl,
  pages,
  activeMatch,
  selectedSourceId,
  onSelectMatch,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(720);
  const [numPages, setNumPages] = useState<number>(pages.length);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) {
        setContainerWidth(Math.max(320, Math.floor(width - 32)));
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setLoadError(null);
  }, [pdfUrl]);

  useEffect(() => {
    if (!activeMatch) {
      return;
    }

    const pageAnchor = document.getElementById(`report-page-${activeMatch.source_page}`)
      ?? document.getElementById(`report-page-${pages.find((page) => page.matches.some((match) => match.match_id === activeMatch.match_id))?.page}`);
    pageAnchor?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeMatch, pages]);

  const visiblePages = useMemo(() => {
    if (!selectedSourceId) {
      return pages;
    }
    return pages.filter((page) => page.matches.some((match) => match.source_id === selectedSourceId));
  }, [pages, selectedSourceId]);

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(241,245,249,0.82))] dark:bg-[linear-gradient(180deg,rgba(18,22,28,0.96),rgba(12,14,18,0.88))] flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center justify-center shadow-sm">
          <FileText className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Document Viewer</p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">{selectedSourceId ? `${visiblePages.length} matching pages focused` : `${numPages} pages rendered with source markers`}</p>
        </div>
        <div className="ml-auto hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 rounded-full border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-zinc-900/60 px-3 py-1.5">
          <ScanSearch className="w-3.5 h-3.5" />
          {selectedSourceId ? "Focused on one source" : "Showing all matches"}
        </div>
      </div>

      <div ref={containerRef} className="flex-1 min-h-0 overflow-y-auto bg-[#cfd4db] dark:bg-[#0d0f13] p-3 sm:p-4 space-y-5">
        <Document
          file={pdfUrl}
          onLoadSuccess={({ numPages }) => {
            setLoadError(null);
            setNumPages(numPages);
          }}
          onLoadError={(error) => {
            const message = error instanceof Error ? error.message : "Unknown PDF render error";
            setLoadError(message);
          }}
          loading={<div className="glass rounded-2xl min-h-[320px] flex items-center justify-center text-slate-500 dark:text-zinc-400"><LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Loading PDF...</div>}
          error={
            <div className="glass rounded-2xl min-h-[320px] flex flex-col items-center justify-center text-center text-slate-500 dark:text-zinc-400 px-6">
              <p className="font-medium text-slate-700 dark:text-zinc-200">Unable to render the stored PDF.</p>
              {loadError ? <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400 max-w-md break-words">{loadError}</p> : null}
            </div>
          }
        >
          {visiblePages.map((page) => (
            <div key={page.page} id={`report-page-${page.page}`}>
              <PageHighlights
                page={page}
                activeMatch={activeMatch}
                selectedSourceId={selectedSourceId}
                onSelectMatch={onSelectMatch}
                width={containerWidth}
              />
            </div>
          ))}
        </Document>
      </div>
    </div>
  );
}