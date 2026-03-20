import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, FileText } from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import SummaryBanner from "./SummaryBanner";
import DocumentPane from "./DocumentPane";
import ResizableSplit from "../ui/ResizableSplit";

interface Props {
  report: PlagiarismReport;
}

const legendItems = [
  { color: "bg-red-500", bg: "bg-red-50 dark:bg-red-900/20", label: "Direct Copy", range: "90%+", icon: AlertTriangle },
  { color: "bg-orange-500", bg: "bg-orange-50 dark:bg-orange-900/20", label: "High", range: "70-89%", icon: AlertTriangle },
  { color: "bg-amber-500", bg: "bg-amber-50 dark:bg-amber-900/20", label: "Moderate", range: "50-69%", icon: Info },
  { color: "bg-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20", label: "Low", range: "30-49%", icon: Info },
];

function LegacySourceDetail({ match }: { match: SentenceMatch | null }) {
  if (!match) {
    return (
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-8 text-center">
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
      </div>
    );
  }

  const labelColors: Record<string, string> = {
    DIRECT_COPY: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    HIGH_SIMILARITY: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
    MODERATE_SIMILARITY: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    LOW_SIMILARITY: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  };

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      <div className="flex items-center justify-between gap-3">
        <span
          className={`text-xs font-semibold px-2 py-1 rounded ${labelColors[match.label] ?? "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"}`}
        >
          {match.label.replace(/_/g, " ")}
        </span>
        <span className="text-lg font-bold text-slate-800 dark:text-slate-100">
          {match.similarity}%
        </span>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span
          className="inline-flex items-center justify-center w-6 h-6 rounded-full text-white font-semibold"
          style={{ backgroundColor: match.source_color }}
        >
          {match.source_number}
        </span>
        <span className="font-medium text-slate-700 dark:text-slate-200">{match.source_file}</span>
        <span>·</span>
        <span>{match.source_dataset}</span>
        <span>·</span>
        <span>Page {match.source_page}</span>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1">
          Your Text
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-200 dark:border-slate-600 leading-relaxed">
          {match.test_sentence}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1">
          Matched Source
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-200 dark:border-slate-600 leading-relaxed">
          {match.source_text}
        </p>
      </div>

      {match.alternatives.length > 1 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2">
            Other Matching Sources
          </h4>
          <div className="space-y-2">
            {match.alternatives.slice(1).map((alt) => (
              <div key={`${match.match_id}-${alt.source_id}`} className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-zinc-900/40 p-3">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full text-white font-semibold" style={{ backgroundColor: alt.source_color }}>
                    {alt.source_number}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-200">{alt.source_file}</span>
                  <span>·</span>
                  <span>{alt.similarity}%</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{alt.source_text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {match.ai_explanation && (
        <div>
          <h4 className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide mb-1">
            AI Explanation
          </h4>
          <pre className="text-xs text-slate-600 dark:text-slate-300 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 border border-blue-200 dark:border-blue-800 whitespace-pre-wrap font-sans leading-relaxed">
            {match.ai_explanation}
          </pre>
        </div>
      )}
    </div>
  );
}

export default function LegacyReportViewer({ report }: Props) {
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);

  const docHeader = (
    <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-zinc-800/50 flex items-center gap-2 flex-shrink-0">
      <FileText className="w-4 h-4 text-slate-500" />
      <span className="text-sm font-medium text-slate-700 dark:text-zinc-300">Document Analysis</span>
      <span className="ml-auto text-xs text-slate-500">{report.total_pages} pages · {report.total_sentences} sentences</span>
    </div>
  );

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <SummaryBanner report={report} />

      <motion.div
        className="flex flex-wrap gap-2 sm:gap-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        {legendItems.map((item, index) => (
          <motion.div
            key={item.label}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl ${item.bg} border border-transparent hover:border-slate-200 dark:hover:border-white/20 transition-colors cursor-help`}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 + index * 0.05 }}
            whileHover={{ scale: 1.02 }}
          >
            <div className={`w-3 h-3 rounded-full ${item.color}`} />
            <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">{item.label}</span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">{item.range}</span>
          </motion.div>
        ))}
      </motion.div>

      <div className="flex flex-col gap-4 min-h-[400px] lg:hidden">
        <motion.div className="glass rounded-2xl overflow-hidden shadow-lg" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.4 }}>
          {docHeader}
          <DocumentPane report={report} activeMatch={activeMatch} onSelectMatch={setActiveMatch} />
        </motion.div>
        <motion.div className="glass rounded-2xl overflow-hidden shadow-lg flex flex-col min-h-[280px]" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.4 }}>
          <AnimatePresence mode="wait">
            <motion.div key={activeMatch?.match_id ?? "empty"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 min-h-0">
              <LegacySourceDetail match={activeMatch} />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      <div className="hidden lg:block min-h-[600px]">
        <ResizableSplit
          left={
            <motion.div className="glass rounded-2xl overflow-hidden shadow-lg h-full flex flex-col" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
              {docHeader}
              <DocumentPane report={report} activeMatch={activeMatch} onSelectMatch={setActiveMatch} />
            </motion.div>
          }
          right={
            <motion.div className="glass rounded-2xl overflow-hidden shadow-lg h-full flex flex-col" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
              <LegacySourceDetail match={activeMatch} />
            </motion.div>
          }
        />
      </div>
    </motion.div>
  );
}