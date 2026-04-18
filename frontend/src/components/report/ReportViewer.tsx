import { useCallback, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Download, Filter, LoaderCircle, X } from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import SourcePane from "./SourcePane";
import LegacyReportViewer from "./LegacyReportViewer";
import PdfDocumentPane from "./PdfDocumentPane";

interface Props {
  report: PlagiarismReport;
  pdfUrl?: string | null;
}

function getSimilarityColor(percent: number): string {
  if (percent >= 70) return "text-red-600 dark:text-red-400";
  if (percent >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-emerald-600 dark:text-emerald-400";
}

export default function ReportViewer({ report, pdfUrl }: Props) {
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const [pdfScrollTargetMatchId, setPdfScrollTargetMatchId] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = useCallback(async () => {
    if (!pdfUrl || downloading) return;
    setDownloading(true);
    try {
      // Lazy-load annotatePdf (and its pdf-lib / pdfjs dependencies) only when
      // the user actually clicks Download. Keeps the initial bundle small.
      const [{ annotatePdf }, response] = await Promise.all([
        import("../../utils/annotatePdf"),
        fetch(pdfUrl),
      ]);
      const pdfBytes = await response.arrayBuffer();
      const annotated = await annotatePdf(pdfBytes, report.pages);
      const blob = new Blob([annotated.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const baseName = report.document_name.replace(/\.pdf$/i, "");
      a.download = `${baseName}_annotated.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to generate annotated PDF:", err);
    } finally {
      setDownloading(false);
    }
  }, [pdfUrl, report, downloading]);

  const focusSource = (sourceId: string | null) => {
    setSelectedSourceId(sourceId);
    setPdfScrollTargetMatchId(null);
    // Reset single-match focus when user returns to source-level selection.
    setActiveMatch(null);
    if (!sourceId) return;

    const nextMatch = report.pages
      .flatMap((page) => page.matches)
      .find((match) => match.source_id === sourceId);

    if (nextMatch) {
      setPdfScrollTargetMatchId(nextMatch.match_id);
    }
  };

  const focusMatchFromPdf = (match: SentenceMatch) => {
    setActiveMatch((prev) => (prev?.match_id === match.match_id ? null : match));
    setSelectedSourceId(match.source_id);
    setPdfScrollTargetMatchId(null);
  };

  const focusMatchFromSource = (match: SentenceMatch) => {
    setActiveMatch((prev) => (prev?.match_id === match.match_id ? null : match));
    setSelectedSourceId(match.source_id);
    setPdfScrollTargetMatchId(match.match_id);
  };

  const selectedSource = useMemo(() => {
    if (!selectedSourceId) return null;
    return (
      report.source_overview.find((s) => s.source_id === selectedSourceId) ||
      report.all_sources.find((s) => s.source_id === selectedSourceId) ||
      null
    );
  }, [selectedSourceId, report]);

  const selectedSourceMatchCount = useMemo(() => {
    if (!selectedSourceId) return 0;
    let count = 0;
    for (const page of report.pages) {
      for (const match of page.matches) {
        if (match.source_id === selectedSourceId) count += 1;
      }
    }
    return count;
  }, [report.pages, selectedSourceId]);

  if (!pdfUrl) {
    return <LegacyReportViewer report={report} />;
  }

  const totalSources = report.source_overview.length;
  const totalMatches = report.pages.reduce((sum, p) => sum + p.matches.length, 0);

  return (
    <motion.div
      className="flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden bg-white dark:bg-zinc-950 h-[calc(100vh-10rem)] min-h-[520px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* ── Top strip ── */}
      <div className="shrink-0 flex items-center gap-4 px-4 sm:px-5 py-2.5 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-white/10">
        <div className="flex-1 min-w-0 flex items-center gap-3">
          <h1 className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
            {report.document_name}
          </h1>
          <span className="hidden sm:inline text-xs text-slate-400 dark:text-zinc-500 whitespace-nowrap">
            {report.total_pages} pages &middot; {totalMatches} matches &middot; {totalSources} sources
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className={`text-2xl font-bold tabular-nums leading-none ${getSimilarityColor(report.overall_plagiarism_percent)}`}>
            {Math.round(report.overall_plagiarism_percent)}%
          </span>
          <span className="hidden sm:inline text-[10px] uppercase tracking-wider text-slate-400 dark:text-zinc-500 leading-tight">
            similar
          </span>

          <div className="w-px h-6 bg-slate-200 dark:bg-white/10" />

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {downloading
              ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
              : <Download className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{downloading ? "Generating..." : "Download"}</span>
          </button>
        </div>
      </div>

      {/* ── Two-pane body ── */}
      <div className="flex-1 min-h-0 grid xl:grid-cols-[1fr_340px] grid-rows-[minmax(0,1fr)]">
        {/* Left: PDF document (+ sticky filter strip when a source is selected) */}
        <div className="min-h-0 overflow-hidden border-r border-slate-200 dark:border-white/10 flex flex-col">
          {selectedSource ? (
            <div
              className="shrink-0 flex items-center gap-2 px-3 py-1.5 border-b border-slate-200 dark:border-white/10 text-xs"
              style={{
                background: `linear-gradient(90deg, ${selectedSource.source_color}22, transparent 60%)`,
              }}
            >
              <Filter className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400 shrink-0" />
              <span
                className="inline-flex items-center justify-center shrink-0 w-5 h-5 rounded text-[10px] font-bold text-white"
                style={{ backgroundColor: selectedSource.source_color }}
              >
                {selectedSource.source_number}
              </span>
              <span className="font-medium text-slate-700 dark:text-zinc-200 truncate">
                {selectedSource.source_dataset}
              </span>
              <span className="text-slate-400 dark:text-zinc-500 truncate hidden sm:inline">
                &middot; {selectedSource.source_file}
              </span>
              <span className="text-slate-500 dark:text-zinc-400 shrink-0 ml-auto">
                {selectedSourceMatchCount} match{selectedSourceMatchCount !== 1 ? "es" : ""} filtered
              </span>
              <button
                type="button"
                onClick={() => focusSource(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-600 dark:text-zinc-300 bg-white/60 dark:bg-zinc-800/70 hover:bg-white dark:hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 transition-colors shrink-0"
                aria-label="Clear source filter"
              >
                <X className="w-3 h-3" />
                Clear filter
              </button>
            </div>
          ) : null}
          <div className="flex-1 min-h-0 overflow-hidden">
            <PdfDocumentPane
              pdfUrl={pdfUrl}
              pages={report.pages}
              activeMatch={activeMatch}
              selectedSourceId={selectedSourceId}
              scrollTargetMatchId={pdfScrollTargetMatchId}
              onSelectMatch={focusMatchFromPdf}
            />
          </div>
        </div>

        {/* Right: Match overview */}
        <div className="min-h-0 overflow-hidden">
          <SourcePane
            report={report}
            activeMatch={activeMatch}
            selectedSourceId={selectedSourceId}
            onSelectSource={focusSource}
            onSelectMatch={focusMatchFromSource}
          />
        </div>
      </div>
    </motion.div>
  );
}
