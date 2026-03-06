import { useState, useRef, useCallback, useMemo } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import { motion } from "framer-motion";
import {
  Download,
  ZoomIn,
  ZoomOut,
  FileWarning,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";
import type { SentenceMatch, PlagiarismReport } from "../../types";
import { SOURCE_COLORS } from "./ReportViewer";

// ── PDF.js worker ────────────────────────────────────────────────

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

// ── Types ────────────────────────────────────────────────────────

interface HighlightOverlay {
  left: number;
  top: number;
  width: number;
  height: number;
  match: SentenceMatch;
  color: { bg: string; light: string; border: string };
  sourceIndex: number;
}

interface DocumentViewProps {
  /** Original uploaded PDF — File object, Blob, or URL string. */
  pdfFile: File | Blob | string | null;
  report: PlagiarismReport;
  /** source_file → 1-based source index (drives color assignment). */
  sourceIndexMap: Map<string, number>;
  onSelectMatch: (match: SentenceMatch) => void;
  activeMatch?: SentenceMatch | null;
}

// ── Utility: locate sentence in text layer → bounding rects ─────

function findSentenceRects(
  textLayerEl: HTMLElement,
  sentence: string,
  containerEl: HTMLElement,
): { left: number; top: number; width: number; height: number }[] {
  const textNodes: Text[] = [];
  let fullText = "";

  const walker = document.createTreeWalker(
    textLayerEl,
    NodeFilter.SHOW_TEXT,
  );
  let node: Node | null;
  while ((node = walker.nextNode())) {
    textNodes.push(node as Text);
    fullText += (node as Text).textContent ?? "";
  }
  if (!fullText.trim()) return [];

  const trimmed = sentence.trim();
  if (!trimmed) return [];

  // Strategy 1: exact match
  let startPos = fullText.indexOf(trimmed);

  // Strategy 2: case-insensitive
  if (startPos === -1) {
    startPos = fullText.toLowerCase().indexOf(trimmed.toLowerCase());
  }

  // Strategy 3: normalised whitespace + case-insensitive
  if (startPos === -1) {
    const normFull = fullText.replace(/\s+/g, " ");
    const normSearch = trimmed.replace(/\s+/g, " ");
    const normIdx = normFull
      .toLowerCase()
      .indexOf(normSearch.toLowerCase());

    if (normIdx !== -1) {
      // Map normalised position back to original position
      let origIdx = 0;
      let normCount = 0;
      for (let i = 0; i < fullText.length && normCount < normIdx; i++) {
        const isWs = /\s/.test(fullText[i]);
        const prevIsWs = i > 0 && /\s/.test(fullText[i - 1]);
        if (isWs && prevIsWs) continue; // collapsed char — skip
        normCount++;
        origIdx = i + 1;
      }
      startPos = origIdx;
    }
  }

  if (startPos === -1) return [];

  const endPos = Math.min(startPos + trimmed.length, fullText.length);

  // Resolve to text DOM nodes
  let charCount = 0;
  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;

  for (const tn of textNodes) {
    const len = tn.length;
    if (!startNode && charCount + len > startPos) {
      startNode = tn;
      startOffset = startPos - charCount;
    }
    if (charCount + len >= endPos) {
      endNode = tn;
      endOffset = Math.min(endPos - charCount, len);
      break;
    }
    charCount += len;
  }

  if (!startNode || !endNode) return [];

  try {
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);

    const containerRect = containerEl.getBoundingClientRect();
    return Array.from(range.getClientRects()).map((r) => ({
      left: r.left - containerRect.left,
      top: r.top - containerRect.top,
      width: r.width,
      height: r.height,
    }));
  } catch {
    return [];
  }
}

// ── Sub-component: single PDF page with highlight overlays ───────

function HighlightedPage({
  pageNumber,
  width,
  matches,
  sourceIndexMap,
  onSelectMatch,
  activeMatch,
}: {
  pageNumber: number;
  width: number;
  matches: SentenceMatch[];
  sourceIndexMap: Map<string, number>;
  onSelectMatch: (m: SentenceMatch) => void;
  activeMatch?: SentenceMatch | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [highlights, setHighlights] = useState<HighlightOverlay[]>([]);

  const computeHighlights = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const textLayer = container.querySelector(
      ".react-pdf__Page__textContent",
    ) as HTMLElement | null;
    if (!textLayer) return;

    const results: HighlightOverlay[] = [];
    const defaultColor = {
      bg: "#94a3b8",
      light: "rgba(148,163,184,0.25)",
      border: "rgba(148,163,184,0.5)",
    };

    for (const match of matches) {
      const rects = findSentenceRects(
        textLayer,
        match.test_sentence,
        container,
      );
      const srcIdx = sourceIndexMap.get(match.source_file);
      const color = srcIdx
        ? SOURCE_COLORS[(srcIdx - 1) % SOURCE_COLORS.length]
        : defaultColor;

      for (const rect of rects) {
        results.push({
          ...rect,
          match,
          color,
          sourceIndex: srcIdx ?? 0,
        });
      }
    }

    setHighlights(results);
  }, [matches, sourceIndexMap]);

  const handleTextLayerSuccess = useCallback(() => {
    // Allow layout to settle before measuring
    requestAnimationFrame(() => computeHighlights());
  }, [computeHighlights]);

  return (
    <div
      ref={containerRef}
      data-pdf-page={pageNumber}
      className="relative inline-block shadow-lg bg-white rounded overflow-hidden"
    >
      <Page
        pageNumber={pageNumber}
        width={width}
        renderAnnotationLayer={false}
        onRenderTextLayerSuccess={handleTextLayerSuccess}
      />

      {/* Highlight overlay layer */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ zIndex: 10 }}
      >
        {highlights.map((h, i) => {
          const isActive =
            activeMatch &&
            activeMatch.test_sentence === h.match.test_sentence &&
            activeMatch.source_file === h.match.source_file;

          return (
            <div
              key={i}
              role="button"
              tabIndex={0}
              onClick={() => onSelectMatch(h.match)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectMatch(h.match);
                }
              }}
              className={`
                absolute pointer-events-auto cursor-pointer
                transition-all duration-150 hover:brightness-90
                ${isActive ? "ring-2 ring-blue-500 ring-offset-1" : ""}
              `}
              style={{
                left: h.left,
                top: h.top,
                width: h.width,
                height: h.height,
                backgroundColor: h.color.light,
                borderBottom: `2px solid ${h.color.border}`,
              }}
              title={`${h.match.similarity}% — ${h.match.source_file}`}
            >
              {/* Inline source chip on the first rect of each match */}
              {i === 0 ||
              highlights[i - 1]?.match.test_sentence !==
                h.match.test_sentence ? (
                <span
                  className="absolute -top-3 -left-1 w-4 h-4 flex items-center justify-center rounded-sm text-[7px] font-bold text-white shadow-sm"
                  style={{ backgroundColor: h.color.bg }}
                >
                  {h.sourceIndex}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Page number label */}
      <div className="absolute bottom-2 right-3 text-[10px] font-medium text-slate-400 dark:text-zinc-500 bg-white/80 dark:bg-zinc-900/80 px-1.5 py-0.5 rounded">
        {pageNumber}
      </div>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────

export default function DocumentView({
  pdfFile,
  report,
  sourceIndexMap,
  onSelectMatch,
  activeMatch,
}: DocumentViewProps) {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageWidth, setPageWidth] = useState(700);
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // page number → matches lookup
  const pageMatchesMap = useMemo(() => {
    const map = new Map<number, SentenceMatch[]>();
    for (const page of report.pages) {
      map.set(page.page, page.matches);
    }
    return map;
  }, [report.pages]);

  // Zoom controls
  const zoomIn = useCallback(
    () => setPageWidth((w) => Math.min(w + 100, 1400)),
    [],
  );
  const zoomOut = useCallback(
    () => setPageWidth((w) => Math.max(w - 100, 400)),
    [],
  );
  const zoomPercent = Math.round((pageWidth / 700) * 100);

  // ── Download handler (client-side PDF) ─────────────────────────

  const handleDownload = useCallback(async () => {
    const container = contentRef.current;
    if (!container) return;

    setDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);

      const pageEls = container.querySelectorAll("[data-pdf-page]");
      if (pageEls.length === 0) {
        toast.error("No pages rendered to export.");
        return;
      }

      // Capture the first page to determine aspect ratio
      const firstCanvas = await html2canvas(pageEls[0] as HTMLElement, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const aspectRatio = firstCanvas.height / firstCanvas.width;

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "px",
        format: [firstCanvas.width / 2, firstCanvas.height / 2],
      });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();

      // Header on the first page
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text(
        `Similarity Report — ${report.document_name}`,
        16,
        20,
      );
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(
        `Similarity Index: ${report.overall_plagiarism_percent}%  |  Generated: ${new Date().toLocaleDateString()}`,
        16,
        34,
      );

      // Render the first page image below header
      const firstImgData = firstCanvas.toDataURL("image/png");
      const margin = 12;
      const headerOffset = 46;
      const imgW = pdfW - margin * 2;
      const imgH = imgW * aspectRatio;
      pdf.addImage(
        firstImgData,
        "PNG",
        margin,
        headerOffset,
        imgW,
        Math.min(imgH, pdfH - headerOffset - margin),
      );

      // Remaining pages
      for (let i = 1; i < pageEls.length; i++) {
        pdf.addPage();
        const canvas = await html2canvas(pageEls[i] as HTMLElement, {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        });
        const imgData = canvas.toDataURL("image/png");
        const ratio = canvas.height / canvas.width;
        const iw = pdfW - margin * 2;
        const ih = iw * ratio;
        pdf.addImage(
          imgData,
          "PNG",
          margin,
          margin,
          iw,
          Math.min(ih, pdfH - margin * 2),
        );
      }

      const safeName = report.document_name.replace(/\.pdf$/i, "");
      pdf.save(`${safeName}_highlighted_report.pdf`);
      toast.success("PDF report downloaded!");
    } catch (err) {
      console.error("PDF export failed:", err);
      toast.error("Failed to generate PDF report.");
    } finally {
      setDownloading(false);
    }
  }, [report]);

  // ── Fallback: no PDF file provided ─────────────────────────────

  if (!pdfFile) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="text-center space-y-4 max-w-sm">
          <FileWarning className="w-14 h-14 mx-auto text-slate-300 dark:text-zinc-600" />
          <h3 className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
            Original PDF Not Available
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-500 leading-relaxed">
            The uploaded document is no longer accessible. Switch to{" "}
            <span className="font-medium text-slate-700 dark:text-zinc-300">
              Text View
            </span>{" "}
            to see highlighted results.
          </p>
        </div>
      </div>
    );
  }

  // ── Main render ────────────────────────────────────────────────

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-zinc-800/50 flex-shrink-0">
        {/* Zoom controls */}
        <button
          onClick={zoomOut}
          className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition-colors"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-xs font-medium text-slate-600 dark:text-zinc-400 w-10 text-center tabular-nums">
          {zoomPercent}%
        </span>
        <button
          onClick={zoomIn}
          className="p-1.5 rounded-md hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 transition-colors"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        {/* Page count */}
        {numPages && (
          <span className="text-xs text-slate-500 dark:text-zinc-400 ml-2">
            {numPages} page{numPages !== 1 && "s"}
          </span>
        )}

        <div className="flex-1" />

        {/* Download button */}
        <motion.button
          onClick={handleDownload}
          disabled={downloading || !numPages}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {downloading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Download PDF Report
        </motion.button>
      </div>

      {/* PDF pages */}
      <div className="flex-1 overflow-auto bg-slate-200 dark:bg-zinc-800">
        <div
          ref={contentRef}
          className="flex flex-col items-center gap-6 py-6 px-4"
        >
          <Document
            file={pdfFile}
            onLoadSuccess={({ numPages: n }) => {
              setNumPages(n);
              setPdfError(false);
            }}
            onLoadError={() => setPdfError(true)}
            loading={
              <div className="flex items-center gap-3 py-20 text-sm text-slate-500 dark:text-zinc-400">
                <Loader2 className="w-5 h-5 animate-spin" />
                Loading PDF…
              </div>
            }
            error={
              <div className="flex flex-col items-center gap-3 py-20 text-sm text-slate-500 dark:text-zinc-400">
                <FileWarning className="w-10 h-10 text-red-400" />
                <p>Failed to load PDF document.</p>
              </div>
            }
          >
            {numPages &&
              !pdfError &&
              Array.from({ length: numPages }, (_, i) => i + 1).map(
                (pageNum) => (
                  <HighlightedPage
                    key={pageNum}
                    pageNumber={pageNum}
                    width={pageWidth}
                    matches={pageMatchesMap.get(pageNum) || []}
                    sourceIndexMap={sourceIndexMap}
                    onSelectMatch={onSelectMatch}
                    activeMatch={activeMatch}
                  />
                ),
              )}
          </Document>
        </div>
      </div>
    </div>
  );
}
