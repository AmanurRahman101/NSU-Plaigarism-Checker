import { useCallback, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Download, FileStack, LoaderCircle } from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import { annotatePdf } from "../../utils/annotatePdf";
import SummaryBanner from "./SummaryBanner";
import SourcePane from "./SourcePane";
import LegacyReportViewer from "./LegacyReportViewer";
import PdfDocumentPane from "./PdfDocumentPane";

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

  const sourceLegend = useMemo(
    () => report.source_overview.slice(0, 6),
    [report.source_overview],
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
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-zinc-100">
              <FileStack className="w-4 h-4" />
              Match Map
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              The numbered sources below mirror the highlights rendered directly on the uploaded PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-200 dark:hover:border-white/20 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {downloading ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {downloading ? "Generating…" : "Download Annotated PDF"}
            </button>
            <div className="w-px h-5 bg-slate-200 dark:bg-white/10 mx-1 hidden lg:block" />
            {sourceLegend.map((source) => (
              <button
                key={source.source_id}
                type="button"
                onClick={() => focusSource(selectedSourceId === source.source_id ? null : source.source_id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs transition-colors ${selectedSourceId === source.source_id ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900" : "border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-300 dark:hover:border-white/20"}`}
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-semibold text-white" style={{ backgroundColor: source.source_color }}>
                  {source.source_number}
                </span>
                <span className="max-w-[10rem] truncate">{source.source_file}</span>
              </button>
            ))}
          </div>
        </div>
      </motion.div>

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
    </motion.div>
  );
}
