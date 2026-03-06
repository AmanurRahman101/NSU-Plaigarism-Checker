import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, List, FileText, Sparkles } from "lucide-react";
import type { SentenceMatch } from "../../types";
import type { AggregatedSource } from "./ReportViewer";

interface Props {
  sources: AggregatedSource[];
  activeSourceIdx: number | null;
  activeMatch: SentenceMatch | null;
  onSelectSource: (idx: number | null) => void;
  onSelectMatch: (m: SentenceMatch) => void;
  onClearMatch: () => void;
  totalSentences: number;
}

/* ── Match Detail Panel ─────────────────────────────────────────── */
function MatchDetail({
  match,
  source,
  onBack,
}: {
  match: SentenceMatch;
  source: AggregatedSource | undefined;
  onBack: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.25 }}
      className="p-4 space-y-4"
    >
      {/* Back button */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to all sources
      </button>

      {/* Source badge */}
      {source && (
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center justify-center w-6 h-6 rounded text-xs font-bold text-white"
            style={{ backgroundColor: source.color.bg }}
          >
            {source.index}
          </span>
          <span className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
            {source.filename}
          </span>
          <span className="ml-auto text-lg font-bold text-slate-800 dark:text-zinc-100">
            {match.similarity}%
          </span>
        </div>
      )}

      {/* Source page info */}
      <div className="text-xs text-slate-500 dark:text-slate-400">
        Page {match.source_page} · {match.label.replace(/_/g, " ")}
      </div>

      {/* Your Text */}
      <div>
        <h4 className="text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
          Submitted Text
        </h4>
        <div
          className="text-sm text-slate-700 dark:text-zinc-200 rounded-lg p-3 border leading-relaxed"
          style={{
            backgroundColor: source ? source.color.light : "rgba(148,163,184,0.1)",
            borderColor: source ? source.color.border : "rgba(148,163,184,0.3)",
          }}
        >
          {match.test_sentence}
        </div>
      </div>

      {/* Source Text */}
      <div>
        <h4 className="text-xs font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wider mb-1.5">
          Matching Source
        </h4>
        <div className="text-sm text-slate-700 dark:text-zinc-200 bg-slate-50 dark:bg-zinc-800/60 rounded-lg p-3 border border-slate-200 dark:border-zinc-700 leading-relaxed">
          {match.source_text}
        </div>
      </div>

      {/* AI Explanation */}
      {match.ai_explanation && (
        <div>
          <h4 className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            AI Analysis
          </h4>
          <pre className="text-xs text-slate-600 dark:text-zinc-300 bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 border border-purple-200 dark:border-purple-800 whitespace-pre-wrap font-sans leading-relaxed">
            {match.ai_explanation}
          </pre>
        </div>
      )}
    </motion.div>
  );
}

/* ── Source List Panel ───────────────────────────────────────────── */
function SourceList({
  sources,
  activeSourceIdx,
  onSelectSource,
  totalSentences,
}: {
  sources: AggregatedSource[];
  activeSourceIdx: number | null;
  onSelectSource: (idx: number | null) => void;
  totalSentences: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* "All Sources" filter toggle */}
      {activeSourceIdx !== null && (
        <motion.button
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => onSelectSource(null)}
          className="w-full px-4 py-2.5 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 border-b border-slate-200 dark:border-white/10 transition-colors text-left flex items-center gap-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Show All Sources
        </motion.button>
      )}

      {/* Source entries */}
      <div className="divide-y divide-slate-100 dark:divide-white/5">
        {sources.map((source, i) => {
          const isSelected = activeSourceIdx === source.index;
          const overlapPct =
            totalSentences > 0
              ? Math.round((source.matchCount / totalSentences) * 100)
              : 0;

          return (
            <motion.button
              key={source.filename}
              onClick={() =>
                onSelectSource(isSelected ? null : source.index)
              }
              className={`w-full text-left px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-zinc-800/50 ${
                isSelected
                  ? "bg-slate-50 dark:bg-zinc-800/50"
                  : ""
              }`}
              style={
                isSelected
                  ? { outline: `2px solid ${source.color.border}`, outlineOffset: "-2px" }
                  : undefined
              }
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <div className="flex items-center gap-2.5">
                {/* Numbered color badge */}
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded text-[10px] font-bold text-white flex-shrink-0"
                  style={{ backgroundColor: source.color.bg }}
                >
                  {source.index}
                </span>

                {/* Source name + meta */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-zinc-100 truncate">
                    {source.filename}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    {source.matchCount} match{source.matchCount !== 1 ? "es" : ""}
                    {" · "}up to {source.maxSimilarity}%
                  </p>
                </div>

                {/* Overlap percentage */}
                <div className="text-right flex-shrink-0">
                  <span className="text-sm font-bold text-slate-800 dark:text-zinc-100">
                    {overlapPct}%
                  </span>
                </div>
              </div>

              {/* Overlap bar */}
              <div className="mt-2 w-full bg-slate-200 dark:bg-zinc-700 rounded-full h-1.5 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: source.color.bg }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(overlapPct, 100)}%` }}
                  transition={{
                    duration: 0.6,
                    delay: 0.2 + i * 0.05,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Empty state */}
      {sources.length === 0 && (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center mb-3">
            <FileText className="w-7 h-7 text-emerald-500" />
          </div>
          <p className="text-slate-600 dark:text-zinc-400 font-medium text-sm">
            No matching sources found
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-500 mt-1">
            Your document appears to be original.
          </p>
        </div>
      )}
    </motion.div>
  );
}

/* ── SourcePane (main export) ───────────────────────────────────── */
export default function SourcePane({
  sources,
  activeSourceIdx,
  activeMatch,
  onSelectSource,
  onSelectMatch: _onSelectMatch,
  onClearMatch,
  totalSentences,
}: Props) {
  const activeMatchSource = activeMatch
    ? sources.find((s) => s.filename === activeMatch.source_file)
    : undefined;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50/50 dark:bg-zinc-800/50 flex items-center gap-2 flex-shrink-0">
        {activeMatch ? (
          <>
            <FileText className="w-4 h-4 text-slate-500" />
            <span className="text-sm font-semibold text-slate-700 dark:text-zinc-300">
              Match Detail
            </span>
            {activeMatchSource && (
              <span
                className="ml-auto inline-flex items-center justify-center w-5 h-5 rounded text-[9px] font-bold text-white"
                style={{ backgroundColor: activeMatchSource.color.bg }}
              >
                {activeMatchSource.index}
              </span>
            )}
          </>
        ) : (
          <>
            <List className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-sm font-bold text-slate-800 dark:text-zinc-100">
              Match Overview
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
              {sources.length} source{sources.length !== 1 ? "s" : ""}
            </span>
          </>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <AnimatePresence mode="wait">
          {activeMatch ? (
            <MatchDetail
              key="detail"
              match={activeMatch}
              source={activeMatchSource}
              onBack={onClearMatch}
            />
          ) : (
            <SourceList
              key="list"
              sources={sources}
              activeSourceIdx={activeSourceIdx}
              onSelectSource={onSelectSource}
              totalSentences={totalSentences}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
