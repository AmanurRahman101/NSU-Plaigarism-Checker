import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Document, Page, pdfjs } from "react-pdf";
import { LoaderCircle } from "lucide-react";
import type { PageResult, SentenceMatch } from "../../types";
import MatchTooltip from "./MatchTooltip";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface Props {
  pdfUrl: string;
  pages: PageResult[];
  activeMatch: SentenceMatch | null;
  selectedSourceId: string | null;
  scrollTargetMatchId: string | null;
  onSelectMatch: (match: SentenceMatch) => void;
  onViewSource?: (match: SentenceMatch) => void;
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
  let idx = haystackLower.indexOf(needleLower, cursor);
  if (idx >= 0) return { start: idx, end: idx + needleLower.length };

  idx = haystackLower.indexOf(needleLower);
  if (idx >= 0) return { start: idx, end: idx + needleLower.length };

  if (needleFuzzy.length >= 8) {
    let fIdx = haystackFuzzy.indexOf(needleFuzzy, cursorFuzzy);
    if (fIdx < 0) fIdx = haystackFuzzy.indexOf(needleFuzzy);
    if (fIdx >= 0) {
      const origStart = mapFuzzyToOrig(haystackLower, fIdx);
      const origEnd = mapFuzzyToOrig(haystackLower, fIdx + needleFuzzy.length);
      if (origStart >= 0) return { start: origStart, end: origEnd };
    }
  }

  if (needleLower.length > 20) {
    const prefixLen = Math.max(15, Math.floor(needleLower.length * 0.6));
    const prefix = needleLower.substring(0, prefixLen);
    idx = haystackLower.indexOf(prefix, cursor);
    if (idx < 0) idx = haystackLower.indexOf(prefix);
    if (idx >= 0) return { start: idx, end: idx + needleLower.length };
  }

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

function mapFuzzyToOrig(original: string, fuzzyPos: number): number {
  let fi = 0;
  for (let oi = 0; oi < original.length; oi++) {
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

interface PageHighlightsProps {
  page: PageResult;
  activeMatch: SentenceMatch | null;
  selectedSourceId: string | null;
  onSelectMatch: (match: SentenceMatch) => void;
  onShowTooltip?: (match: SentenceMatch, position: { x: number; y: number }) => void;
  width: number;
}

function PageHighlights({
  page,
  activeMatch,
  selectedSourceId,
  onSelectMatch,
  onShowTooltip,
  width,
}: PageHighlightsProps) {
  const pageShellRef = useRef<HTMLDivElement | null>(null);
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([]);
  const [badges, setBadges] = useState<BadgePosition[]>([]);
  const [surfaceMetrics, setSurfaceMetrics] = useState<PageSurfaceMetrics>({ width, height: width * 1.414 });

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

    const allSpans = Array.from(textLayer.querySelectorAll("span"));
    const spans = allSpans.filter(
      (s): s is HTMLSpanElement =>
        s instanceof HTMLSpanElement &&
        !s.querySelector("span") &&
        !s.classList.contains("endOfContent"),
    );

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

      if (matchEnd > searchCursor) {
        searchCursor = matchEnd;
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
  }, []);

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
      <div className="bg-[#d6d9de] dark:bg-[#111317] px-2 py-3 sm:px-4 sm:py-4">
        <div ref={pageShellRef} className="relative report-pdf-shell mx-auto" style={{ width: surfaceMetrics.width }}>
          <Page
            pageNumber={page.page}
            width={width}
            className="report-pdf-page"
            renderAnnotationLayer={false}
            renderTextLayer
            onRenderTextLayerSuccess={handleTextLayerSuccess}
            loading={<div className="min-h-[480px] flex items-center justify-center text-slate-500 dark:text-zinc-400"><LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Rendering page...</div>}
          />

          {/* Highlight overlay layer */}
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
                  onClick={(e) => {
                    const match = page.matches.find((m) => m.match_id === rect.matchId);
                    if (match && onShowTooltip) {
                      const rect = (e.target as HTMLElement).getBoundingClientRect();
                      onShowTooltip(match, { x: rect.left + rect.width / 2, y: rect.top });
                    } else if (match) {
                      onSelectMatch(match);
                    }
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
                onClick={(e) => {
                  const match = page.matches.find((item) => item.match_id === badge.matchId);
                  if (match && onShowTooltip) {
                    const rect = (e.target as HTMLElement).getBoundingClientRect();
                    onShowTooltip(match, { x: rect.left + rect.width / 2, y: rect.top });
                  } else if (match) {
                    onSelectMatch(match);
                  }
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
  scrollTargetMatchId,
  onSelectMatch,
  onViewSource,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(720);
  const [numPages, setNumPages] = useState<number>(pages.length);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [docKey, setDocKey] = useState(0);

  const [tooltipMatch, setTooltipMatch] = useState<SentenceMatch | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleShowTooltip = useCallback((match: SentenceMatch, position: { x: number; y: number }) => {
    setTooltipMatch(match);
    setTooltipPosition(position);
  }, []);

  const handleCloseTooltip = useCallback(() => {
    setTooltipMatch(null);
  }, []);

  const handleViewFullSource = useCallback(() => {
    if (tooltipMatch && onViewSource) {
      onViewSource(tooltipMatch);
      handleCloseTooltip();
    }
  }, [tooltipMatch, onViewSource, handleCloseTooltip]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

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
    setDocKey(0);
    const timer = setTimeout(() => setDocKey(1), 80);
    return () => clearTimeout(timer);
  }, [pdfUrl]);

  useEffect(() => {
    if (!scrollTargetMatchId || !containerRef.current) return;

    const targetPage = pages.find((page) =>
      page.matches.some((match) => match.match_id === scrollTargetMatchId)
    );
    if (!targetPage) return;

    const pageAnchor = containerRef.current.querySelector(`#report-page-${targetPage.page}`);
    if (!(pageAnchor instanceof HTMLElement)) return;

    const container = containerRef.current;
    const containerRect = container.getBoundingClientRect();
    const pageRect = pageAnchor.getBoundingClientRect();
    const targetTop = container.scrollTop + (pageRect.top - containerRect.top) - (container.clientHeight * 0.15);

    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  }, [pages, scrollTargetMatchId]);

  const visiblePages = useMemo(() => {
    if (!selectedSourceId) return pages;
    return pages.filter((page) => page.matches.some((match) => match.source_id === selectedSourceId));
  }, [pages, selectedSourceId]);

  // suppress unused-var lint for numPages (used by ResizeObserver side-effect)
  void numPages;

  return (
    <div className="h-full flex flex-col min-h-0">
      <div ref={containerRef} className="flex-1 min-h-0 overflow-y-auto bg-[#cfd4db] dark:bg-[#0d0f13] space-y-1">
        {docKey === 0 ? (
          <div className="min-h-[320px] flex items-center justify-center text-slate-500 dark:text-zinc-400">
            <LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Loading PDF...
          </div>
        ) : (
        <Document
          key={`${pdfUrl}-${docKey}`}
          file={pdfUrl}
          onLoadSuccess={({ numPages: n }) => {
            setLoadError(null);
            setNumPages(n);
          }}
          onLoadError={(error) => {
            const message = error instanceof Error ? error.message : "Unknown PDF render error";
            setLoadError(message);
          }}
          loading={<div className="min-h-[320px] flex items-center justify-center text-slate-500 dark:text-zinc-400"><LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Loading PDF...</div>}
          error={
            <div className="min-h-[320px] flex flex-col items-center justify-center text-center text-slate-500 dark:text-zinc-400 px-6">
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
                onShowTooltip={handleShowTooltip}
                width={containerWidth}
              />
            </div>
          ))}
        </Document>
        )}
      </div>

      {tooltipMatch && (
        <MatchTooltip
          match={tooltipMatch}
          position={tooltipPosition}
          onClose={handleCloseTooltip}
          onViewFullSource={handleViewFullSource}
        />
      )}
    </div>
  );
}
