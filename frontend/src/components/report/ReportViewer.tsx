import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, FileText } from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import SummaryBanner from "./SummaryBanner";
import DocumentPane from "./DocumentPane";
import SourcePane from "./SourcePane";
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

export default function ReportViewer({ report }: Props) {
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);

  return (
    <motion.div 
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <SummaryBanner report={report} />

      {/* Legend */}
      <motion.div 
        className="flex flex-wrap gap-2 sm:gap-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        {legendItems.map((item, index) => {
          return (
            <motion.div
              key={item.label}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl ${item.bg} border border-transparent hover:border-slate-200 dark:hover:border-white/20 transition-colors cursor-help`}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 + index * 0.05 }}
              whileHover={{ scale: 1.02 }}
            >
              <div className={`w-3 h-3 rounded-full ${item.color}`} />
              <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                {item.label}
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                {item.range}
              </span>
            </motion.div>
          );
        })}
      </motion.div>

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
    </motion.div>
  );
}
