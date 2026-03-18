import { useCallback, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Download, FileStack, LoaderCircle, X } from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import { annotatePdf } from "../../utils/annotatePdf";
import SummaryBanner from "./SummaryBanner";
import SourcePane from "./SourcePane";
<<<<<<< HEAD
import ResizableSplit from "../ui/ResizableSplit";
=======
import LegacyReportViewer from "./LegacyReportViewer";
import PdfDocumentPane from "./PdfDocumentPane";
>>>>>>> origin/amanur

interface Props {
  report: PlagiarismReport;
  pdfUrl?: string | null;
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
      const response = await fetch(pdfUrl);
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

  const activeSource = useMemo(
    () => report.source_overview.find(s => s.source_id === selectedSourceId),
    [report.source_overview, selectedSourceId],
  );

  const focusSource = (sourceId: string | null) => {
    setSelectedSourceId(sourceId);
    setPdfScrollTargetMatchId(null);
    if (!sourceId) {
      return;
    }

    const nextMatch = report.pages
      .flatMap((page) => page.matches)
      .find((match) => match.source_id === sourceId);

    if (nextMatch) {
      setActiveMatch(nextMatch);
      setPdfScrollTargetMatchId(nextMatch.match_id);
    }
  };

  const focusMatchFromPdf = (match: SentenceMatch) => {
    setActiveMatch(match);
    setSelectedSourceId(match.source_id);
    setPdfScrollTargetMatchId(null);
  };

  const focusMatchFromSource = (match: SentenceMatch) => {
    setActiveMatch(match);
    setSelectedSourceId(match.source_id);
    setPdfScrollTargetMatchId(match.match_id);
  };

  if (!pdfUrl) {
    return <LegacyReportViewer report={report} />;
  }

  return (
    <motion.div
      className="space-y-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <SummaryBanner report={report} />

      <motion.div
        className="glass rounded-2xl p-4 sm:p-5"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center justify-between w-full sm:w-auto sm:flex-1 gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-zinc-100">
              <FileStack className="w-4 h-4 text-blue-500" />
              Document View
            </div>

            {activeSource && (
              <div className="ml-auto hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 rounded-full border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-zinc-900/60 px-3 py-1.5 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeSource.source_color }} />
                <span className="font-medium truncate max-w-[12rem]">Focused: {activeSource.source_file}</span>
                <div className="w-px h-3 bg-slate-200 dark:bg-white/10 mx-0.5" />
                <button
                  type="button"
                  onClick={() => focusSource(null)}
                  className="flex items-center gap-1 hover:text-slate-800 dark:hover:text-zinc-200 transition-colors font-semibold"
                >
                  <X className="w-3 h-3" />
                  Clear focus
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="w-full sm:w-auto inline-flex justify-center items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-4 py-2.5 sm:py-2 text-xs font-semibold text-slate-700 transition-all hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-200 dark:hover:border-white/20 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {downloading ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {downloading ? "Generating…" : "Download Annotated PDF"}
            </button>
          </div>
        </div>
      </motion.div>

<<<<<<< HEAD
      {/* Source pane content — shared between mobile and desktop */}
      {(() => {
        const sourcePaneContent = (
          <AnimatePresence mode="wait">
            {activeMatch ? (
              <motion.div
                key="source"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 min-h-0 overflow-y-auto"
              >
                <SourcePane match={activeMatch} />
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 min-h-0 flex flex-col items-center justify-center p-8 text-center"
              >
                <motion.div
                  className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mb-4"
                  animate={{ scale: [1, 1.05, 1], rotate: [0, 5, -5, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                >
                  <CheckCircle2 className="w-8 h-8 text-slate-400 dark:text-zinc-500" />
                </motion.div>
                <p className="text-slate-600 dark:text-zinc-400 font-medium mb-1">
                  Select a highlighted sentence
                </p>
                <p className="text-sm text-slate-500 dark:text-zinc-500">
                  Click any highlighted text in the document to view its source and AI analysis
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        );

        const docHeader = (
          <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-zinc-800/50 flex items-center gap-2 flex-shrink-0">
            <FileText className="w-4 h-4 text-slate-500" />
            <span className="text-sm font-medium text-slate-700 dark:text-zinc-300">Document Analysis</span>
            <span className="ml-auto text-xs text-slate-500">{report.total_pages} pages · {report.total_sentences} sentences</span>
          </div>
        );

        return (
          <>
            {/* Mobile: stacked */}
            <div className="flex flex-col gap-4 min-h-[400px] lg:hidden">
              <motion.div
                className="glass rounded-2xl overflow-hidden shadow-lg"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.4 }}
              >
                {docHeader}
                <DocumentPane report={report} activeMatch={activeMatch} onSelectMatch={setActiveMatch} />
              </motion.div>
              <motion.div
                className="glass rounded-2xl overflow-hidden shadow-lg flex flex-col min-h-[280px]"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.4 }}
              >
                {sourcePaneContent}
              </motion.div>
            </div>

            {/* Desktop: resizable drag-to-split */}
            <div className="hidden lg:block min-h-[600px]">
              <ResizableSplit
                left={
                  <motion.div
                    className="glass rounded-2xl overflow-hidden shadow-lg h-full flex flex-col"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {docHeader}
                    <DocumentPane report={report} activeMatch={activeMatch} onSelectMatch={setActiveMatch} />
                  </motion.div>
                }
                right={
                  <motion.div
                    className="glass rounded-2xl overflow-hidden shadow-lg h-full flex flex-col"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {sourcePaneContent}
                  </motion.div>
                }
              />
            </div>
          </>
        );
      })()}
=======
      <div className="grid gap-4 min-h-[700px] xl:grid-cols-[minmax(0,7fr)_minmax(18rem,3fr)] xl:h-[82vh] xl:max-h-[82vh] xl:min-h-0 xl:items-stretch">
        <motion.div className="glass rounded-[1.75rem] overflow-hidden shadow-lg min-h-[560px] xl:min-h-0 xl:h-full" initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25, duration: 0.45 }}>
          <PdfDocumentPane
            pdfUrl={pdfUrl}
            pages={report.pages}
            activeMatch={activeMatch}
            selectedSourceId={selectedSourceId}
            scrollTargetMatchId={pdfScrollTargetMatchId}
            onSelectMatch={focusMatchFromPdf}
          />
        </motion.div>

        <motion.div className="glass rounded-[1.75rem] overflow-hidden shadow-lg min-h-[560px] xl:min-h-0 xl:h-full" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.45 }}>
          <SourcePane
            report={report}
            activeMatch={activeMatch}
            selectedSourceId={selectedSourceId}
            onSelectSource={focusSource}
            onSelectMatch={focusMatchFromSource}
          />
        </motion.div>
      </div>
>>>>>>> origin/amanur
    </motion.div>
  );
}
