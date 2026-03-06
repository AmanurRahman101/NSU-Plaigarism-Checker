import { useState, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { FileText, Download, FileJson, Calendar, Hash, User, Layers } from "lucide-react";
import toast from "react-hot-toast";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import api from "../../api/client";
import SummaryBanner from "./SummaryBanner";
import DocumentPane from "./DocumentPane";
import SourcePane from "./SourcePane";
import ResizableSplit from "../ui/ResizableSplit";

/* ── iThenticate-style source color palette ───────────────────── */
export const SOURCE_COLORS = [
  { bg: "#e74c3c", light: "rgba(231, 76, 60, 0.18)",  border: "rgba(231, 76, 60, 0.5)"  },
  { bg: "#3498db", light: "rgba(52, 152, 219, 0.18)", border: "rgba(52, 152, 219, 0.5)" },
  { bg: "#2ecc71", light: "rgba(46, 204, 113, 0.18)", border: "rgba(46, 204, 113, 0.5)" },
  { bg: "#f39c12", light: "rgba(243, 156, 18, 0.18)", border: "rgba(243, 156, 18, 0.5)" },
  { bg: "#9b59b6", light: "rgba(155, 89, 182, 0.18)", border: "rgba(155, 89, 182, 0.5)" },
  { bg: "#1abc9c", light: "rgba(26, 188, 156, 0.18)", border: "rgba(26, 188, 156, 0.5)" },
  { bg: "#e67e22", light: "rgba(230, 126, 34, 0.18)", border: "rgba(230, 126, 34, 0.5)" },
  { bg: "#34495e", light: "rgba(52, 73, 94, 0.18)",   border: "rgba(52, 73, 94, 0.5)"   },
  { bg: "#c0392b", light: "rgba(192, 57, 43, 0.18)",  border: "rgba(192, 57, 43, 0.5)"  },
  { bg: "#16a085", light: "rgba(22, 160, 133, 0.18)", border: "rgba(22, 160, 133, 0.5)" },
];

export interface SourceColor {
  bg: string;
  light: string;
  border: string;
}

export interface AggregatedSource {
  index: number;          // 1-based
  filename: string;
  color: SourceColor;
  matchCount: number;
  maxSimilarity: number;
  overlapPercent: number; // % of document sentences matched by this source
  matches: SentenceMatch[];
}

interface Props {
  report: PlagiarismReport;
  /** pass the DB id so download buttons work (from check result or history) */
  reportId?: number;
}

/* ── iThenticate-style Document Info Bar ───────────────────────── */
function DocumentInfoBar({
  report,
  resolvedId,
}: {
  report: PlagiarismReport;
  resolvedId: number | undefined;
}) {
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const infoItems = [
    { icon: FileText, label: "Document", value: report.document_name },
    { icon: User, label: "Author", value: "Submitted by user" },
    { icon: Calendar, label: "Date", value: dateStr },
    { icon: Layers, label: "Pages", value: `${report.total_pages} pages` },
    ...(resolvedId
      ? [{ icon: Hash, label: "Report ID", value: `#${resolvedId}` }]
      : []),
  ];

  return (
    <motion.div
      className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-white/10"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.12 }}
    >
      {infoItems.map((item, i) => {
        const Icon = item.icon;
        return (
          <div key={i} className="flex items-center gap-1.5 text-sm">
            <Icon className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
            <span className="text-slate-500 dark:text-zinc-400 font-medium">
              {item.label}:
            </span>
            <span className="text-slate-800 dark:text-zinc-100 font-semibold truncate max-w-[220px]">
              {item.value}
            </span>
          </div>
        );
      })}
    </motion.div>
  );
}

export default function ReportViewer({ report, reportId }: Props) {
  const [activeSourceIdx, setActiveSourceIdx] = useState<number | null>(null);
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);
  const [downloading, setDownloading] = useState<"json" | "pdf" | null>(null);

  const resolvedId = reportId ?? report.report_id;

  /* ── Aggregate matches by source file ────────────────────── */
  const sources = useMemo(() => {
    const map = new Map<string, SentenceMatch[]>();
    for (const page of report.pages) {
      for (const match of page.matches) {
        const existing = map.get(match.source_file) || [];
        existing.push(match);
        map.set(match.source_file, existing);
      }
    }

    const sorted = Array.from(map.entries())
      .map(([filename, matches]) => ({
        filename,
        matches,
        maxSimilarity: Math.max(...matches.map((m) => m.similarity)),
        matchCount: matches.length,
      }))
      .sort((a, b) => b.maxSimilarity - a.maxSimilarity || b.matchCount - a.matchCount);

    return sorted.map((s, i): AggregatedSource => ({
      index: i + 1,
      filename: s.filename,
      color: SOURCE_COLORS[i % SOURCE_COLORS.length],
      matchCount: s.matchCount,
      maxSimilarity: s.maxSimilarity,
      overlapPercent:
        report.total_sentences > 0
          ? Math.round((s.matchCount / report.total_sentences) * 100)
          : 0,
      matches: s.matches,
    }));
  }, [report]);

  /* ── Lookup: source_file → source index ─────────────────── */
  const sourceIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    sources.forEach((s) => map.set(s.filename, s.index));
    return map;
  }, [sources]);

  const handleSelectMatch = useCallback((match: SentenceMatch) => {
    setActiveMatch(match);
  }, []);

  const handleClearMatch = useCallback(() => {
    setActiveMatch(null);
  }, []);

  const handleSelectSource = useCallback((idx: number | null) => {
    setActiveSourceIdx(idx);
    setActiveMatch(null);
  }, []);

  /* ── Download handlers ──────────────────────────────────── */
  const handleDownload = useCallback(
    async (format: "json" | "pdf") => {
      if (!resolvedId) {
        toast.error("Report ID not available for download.");
        return;
      }
      setDownloading(format);
      try {
        const resp = await api.get(
          `/check/history/${resolvedId}/download/${format}`,
          { responseType: format === "pdf" ? "blob" : "json" },
        );

        let blob: Blob;
        let ext: string;
        if (format === "pdf") {
          blob = new Blob([resp.data], { type: "application/pdf" });
          ext = "pdf";
        } else {
          const jsonStr = JSON.stringify(resp.data, null, 2);
          blob = new Blob([jsonStr], { type: "application/json" });
          ext = "json";
        }

        const safeName = report.document_name.replace(/\.pdf$/i, "");
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${safeName}_report.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success(`${format.toUpperCase()} report downloaded.`);
      } catch {
        toast.error(`Failed to download ${format.toUpperCase()} report.`);
      } finally {
        setDownloading(null);
      }
    },
    [resolvedId, report.document_name],
  );

  /* ── Layout pieces ──────────────────────────────────────── */
  const docHeader = (
    <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-zinc-800/50 flex items-center gap-2 flex-shrink-0">
      <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
      <span className="text-sm font-bold text-slate-800 dark:text-zinc-100">
        Document Viewer
      </span>
      <span className="ml-auto text-xs text-slate-500 dark:text-zinc-400">
        {report.document_name}
      </span>
    </div>
  );

  const docPane = (
    <>
      {docHeader}
      <DocumentPane
        report={report}
        sources={sources}
        sourceIndexMap={sourceIndexMap}
        activeSourceIdx={activeSourceIdx}
        activeMatch={activeMatch}
        onSelectMatch={handleSelectMatch}
      />
    </>
  );

  const sourcePane = (
    <SourcePane
      sources={sources}
      activeSourceIdx={activeSourceIdx}
      activeMatch={activeMatch}
      onSelectSource={handleSelectSource}
      onSelectMatch={handleSelectMatch}
      onClearMatch={handleClearMatch}
      totalSentences={report.total_sentences}
    />
  );

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <SummaryBanner report={report} totalSources={sources.length} />

      {/* iThenticate-style Document Info Bar */}
      <DocumentInfoBar report={report} resolvedId={resolvedId} />

      {/* Download Toolbar */}
      {resolvedId && (
        <motion.div
          className="flex flex-wrap items-center gap-3"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
            Download Report
          </span>
          <motion.button
            onClick={() => handleDownload("pdf")}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 text-sm font-medium transition-colors disabled:opacity-50"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {downloading === "pdf" ? (
              <motion.div
                className="w-4 h-4 border-2 border-red-300 border-t-red-600 rounded-full"
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              />
            ) : (
              <Download className="w-4 h-4" />
            )}
            PDF
          </motion.button>
          <motion.button
            onClick={() => handleDownload("json")}
            disabled={downloading !== null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-sm font-medium transition-colors disabled:opacity-50"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {downloading === "json" ? (
              <motion.div
                className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full"
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              />
            ) : (
              <FileJson className="w-4 h-4" />
            )}
            JSON
          </motion.button>
        </motion.div>
      )}

      {/* Mobile: stacked */}
      <div className="flex flex-col gap-4 min-h-[400px] lg:hidden">
        <motion.div
          className="glass rounded-2xl overflow-hidden shadow-lg"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
        >
          {docPane}
        </motion.div>
        <motion.div
          className="glass rounded-2xl overflow-hidden shadow-lg flex flex-col min-h-[320px]"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.4 }}
        >
          {sourcePane}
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
              transition={{ delay: 0.2, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              {docPane}
            </motion.div>
          }
          right={
            <motion.div
              className="glass rounded-2xl overflow-hidden shadow-lg h-full flex flex-col"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              {sourcePane}
            </motion.div>
          }
        />
      </div>
    </motion.div>
  );
}
