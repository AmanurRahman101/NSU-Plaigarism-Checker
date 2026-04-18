import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Document, Page, pdfjs } from "react-pdf";
import { LoaderCircle } from "lucide-react";
import type { PageResult, SentenceMatch } from "../../types";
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

function toFuzzyKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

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
  scale: number;
}

function PageHighlights({
  page,
  activeMatch,
  selectedSourceId,
  onSelectMatch,
  scale,
}: PageHighlightsProps) {
  const pageShellRef = useRef<HTMLDivElement | null>(null);
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([]);
  const [badges, setBadges] = useState<BadgePosition[]>([]);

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

    const surfaceW = pageSurface.offsetWidth;
    const surfaceH = pageSurface.offsetHeight;
    if (!surfaceW || !surfaceH) return;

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

        // Store as percentage of page surface so positions stay correct on resize
        rects.push({
          matchId: match.match_id,
          sourceId: match.source_id,
          sourceNumber: match.source_number,
          sourceColor: match.source_color,
          top: ((sr.top - pageRect.top) / surfaceH) * 100,
          left: ((sr.left - pageRect.left) / surfaceW) * 100,
          width: (sr.width / surfaceW) * 100,
          height: (sr.height / surfaceH) * 100,
        });
      }

      if (firstSpanRect) {
        const badgeTopPx = firstSpanRect.top - pageRect.top;
        const badgeLeftPx = firstSpanRect.left - pageRect.left - 26;
        nextBadges.push({
          matchId: match.match_id,
          sourceNumber: match.source_number,
          sourceColor: match.source_color,
          top: (Math.max(badgeTopPx - 4, 8) / surfaceH) * 100,
          left: (Math.max(badgeLeftPx, 6) / surfaceW) * 100,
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

  // Recompute when the container width changes (responsive resize).
  // Debounced via rAF + trailing timeout so a single resize gesture does not
  // trigger dozens of full text-span scans per page.
  useEffect(() => {
    const shell = pageShellRef.current;
    if (!shell) return;

    let rafId = 0;
    let lastWidth = shell.offsetWidth;
    let lastHeight = shell.offsetHeight;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      // Skip recompute for sub-pixel jitter that does not meaningfully change layout.
      if (Math.abs(width - lastWidth) < 2 && Math.abs(height - lastHeight) < 2) {
        return;
      }
      lastWidth = width;
      lastHeight = height;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        computeOverlayRects();
      });
    });
    observer.observe(shell);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [computeOverlayRects]);

  return (
    <motion.section
      className="overflow-hidden w-full flex justify-center"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="bg-[#d6d9de] dark:bg-[#111317] px-2 py-3 sm:px-4 sm:py-4 min-w-max">
        <div ref={pageShellRef} className="relative report-pdf-shell shrink-0 w-fit">
          <Page
            pageNumber={page.page}
            scale={scale}
            className="report-pdf-page"
            renderAnnotationLayer={false}
            renderTextLayer
            onRenderTextLayerSuccess={handleTextLayerSuccess}
            loading={<div className="min-h-[480px] flex items-center justify-center text-slate-500 dark:text-zinc-400"><LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Rendering page...</div>}
          />

          {/* Highlight overlay layer — percentage-based positioning */}
          <div className="pointer-events-none absolute inset-0" style={{ zIndex: 3 }}>
            {highlightRects.map((rect, i) => {
              const isFocused = selectedSourceId ? rect.sourceId === selectedSourceId : true;
              const isActive = activeMatch?.match_id === rect.matchId;
              const singleFocusMode =
                !!activeMatch &&
                !!selectedSourceId &&
                activeMatch.source_id === selectedSourceId;
              const shouldFill =
                !singleFocusMode
                  ? true
                  : isActive;
              const fillAlpha = shouldFill
                ? (isFocused ? 0.35 : 0.08)
                : 0;
              return (
                <div
                  key={`hl-${rect.matchId}-${i}`}
                  className="absolute pointer-events-auto cursor-pointer"
                  style={{
                    top: `${rect.top}%`,
                    left: `${rect.left}%`,
                    width: `${rect.width}%`,
                    height: `${rect.height}%`,
                    backgroundColor: hexToRgba(rect.sourceColor, fillAlpha),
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

          {/* Source number badges — percentage-based positioning */}
          <div className="pointer-events-none absolute inset-0" style={{ zIndex: 4 }}>
            {badges.map((badge) => (
              <button
                key={badge.matchId}
                type="button"
                className="pointer-events-auto absolute inline-flex items-center justify-center min-w-6 h-6 px-1 rounded-md text-[11px] font-bold text-white shadow-[0_8px_20px_rgba(15,23,42,0.22)] border border-white/30"
                style={{
                  top: `${badge.top}%`,
                  left: `${badge.left}%`,
                  backgroundColor: badge.sourceColor,
                }}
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

// ── Viewport-gated page mount ────────────────────────────────────
// For 100+ page documents, eagerly mounting every <Page> (canvas + text
// layer) creates a huge amount of offscreen work. We reserve space with a
// placeholder and only mount the real page the first time it enters the
// viewport (+ a rootMargin buffer). Pages are never unmounted once mounted
// so state, highlights, and scroll anchors remain stable.
interface VirtualPageProps {
  page: PageResult;
  containerWidth: number;
  children: () => React.ReactNode;
}

function VirtualPage({ page, containerWidth, children }: VirtualPageProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  // Lazy init: if the environment has no IntersectionObserver (very old
  // browsers / SSR), fall back to mounting immediately so the page still
  // renders. Doing this at initial state time avoids an in-effect setState.
  const [mounted, setMounted] = useState(
    () => typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    if (mounted) return;
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setMounted(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "600px 0px 600px 0px", threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted]);

  // A4/Letter aspect ratio ~1.3×–1.414×. Using 1.33 as a reasonable default
  // so placeholders reserve roughly the right scroll height.
  const placeholderHeight = Math.max(480, Math.round(containerWidth * 1.33));

  return (
    <div
      ref={ref}
      id={`report-page-${page.page}`}
      className="w-full"
      style={mounted ? undefined : { minHeight: placeholderHeight }}
    >
      {mounted ? (
        children()
      ) : (
        <div
          className="flex items-center justify-center text-slate-400 dark:text-zinc-500 text-xs"
          style={{ minHeight: placeholderHeight }}
        >
          <LoaderCircle className="w-4 h-4 animate-spin-slow mr-2" />
          Page {page.page}
        </div>
      )}
    </div>
  );
}

export default function PdfDocumentPane({
  pdfUrl,
  pages,
  activeMatch,
  selectedSourceId,
  scrollTargetMatchId,
  onSelectMatch,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(720);
  const [numPages, setNumPages] = useState<number>(pages.length);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [docKey, setDocKey] = useState(0);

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

  void numPages;

  return (
    <div className="h-full flex flex-col min-h-0">
      <div ref={containerRef} className="flex-1 min-h-0 overflow-auto bg-[#cfd4db] dark:bg-[#0d0f13] space-y-1">
        {docKey === 0 ? (
          <div className="min-h-[320px] flex items-center justify-center text-slate-500 dark:text-zinc-400">
            <LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />Loading PDF...
          </div>
        ) : (
        <div className="flex flex-col items-center w-full min-w-fit">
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
          {visiblePages.map((page) => {
            const uniformScale = containerWidth / 612;
            return (
              <VirtualPage key={page.page} page={page} containerWidth={containerWidth}>
                {() => (
                  <PageHighlights
                    page={page}
                    activeMatch={activeMatch}
                    selectedSourceId={selectedSourceId}
                    onSelectMatch={onSelectMatch}
                    scale={uniformScale}
                  />
                )}
              </VirtualPage>
            );
          })}
          </Document>
        </div>
        )}
      </div>
    </div>
  );
}
