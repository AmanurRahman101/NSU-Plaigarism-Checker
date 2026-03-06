import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ExternalLink,
  LayoutList,
  Sparkles,
} from "lucide-react";
import type { SentenceMatch } from "../../types";
import type { AggregatedSource } from "./ReportViewer";

// ── Props ────────────────────────────────────────────────────────

interface MatchOverviewProps {
  sources: AggregatedSource[];
  /** The currently selected match from the document pane (drives side-by-side view). */
  activeMatch: SentenceMatch | null;
  /** Called when the user clicks "Back" to return to the overview list. */
  onClearMatch: () => void;
}

// ── Helpers ──────────────────────────────────────────────────────

function similarityColor(percent: number): string {
  if (percent >= 75) return "text-red-600 dark:text-red-400";
  if (percent >= 50) return "text-orange-500 dark:text-orange-400";
  if (percent >= 25) return "text-yellow-600 dark:text-yellow-400";
  return "text-green-600 dark:text-green-400";
}

// ── Side-by-Side Comparison View ─────────────────────────────────

function SideBySideView({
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
      key="side-by-side"
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 30 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="flex flex-col h-full"
    >
      {/* Back button header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-zinc-800/50">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to overview
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Source badge + similarity */}
        {source && (
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex items-center justify-center w-7 h-7 rounded text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: source.color.bg }}
            >
              {source.index}
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
                {source.filename}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Page {match.source_page} &middot;{" "}
                {match.label.replace(/_/g, " ")}
              </p>
            </div>
            <span
              className={`text-xl font-bold ${similarityColor(match.similarity)}`}
            >
              {match.similarity}%
            </span>
          </div>
        )}

        {/* Submitted text */}
        <div>
          <h4 className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-widest mb-2">
            Submitted Text
          </h4>
          <div
            className="text-sm leading-relaxed text-slate-800 dark:text-zinc-100 rounded-xl p-4 border-l-4"
            style={{
              backgroundColor: source ? source.color.light : "rgba(148,163,184,0.08)",
              borderLeftColor: source ? source.color.bg : "#94a3b8",
            }}
          >
            {match.test_sentence}
          </div>
        </div>

        {/* Matching source text */}
        <div>
          <h4 className="text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-widest mb-2">
            Matching Source
          </h4>
          <div className="text-sm leading-relaxed text-slate-800 dark:text-zinc-100 rounded-xl p-4 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200 dark:border-zinc-700 border-l-4 border-l-slate-400 dark:border-l-zinc-500">
            {match.source_text}
          </div>
        </div>

        {/* AI explanation (if present) */}
        {match.ai_explanation && (
          <div>
            <h4 className="text-[11px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-widest mb-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              AI Analysis
            </h4>
            <pre className="text-xs leading-relaxed text-slate-700 dark:text-zinc-300 bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4 border border-purple-200 dark:border-purple-800 whitespace-pre-wrap font-sans">
              {match.ai_explanation}
            </pre>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ── Source List Row ───────────────────────────────────────────────

function SourceRow({
  source,
  index,
}: {
  source: AggregatedSource;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      className="border-b border-slate-100 dark:border-white/5"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Color chip with index */}
        <span
          className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded text-[11px] font-bold text-white shadow-sm"
          style={{ backgroundColor: source.color.bg }}
        >
          {source.index}
        </span>

        {/* Source info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-800 dark:text-zinc-100 truncate">
            {source.filename}
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {source.matchCount} match{source.matchCount !== 1 && "es"} &middot;
            up to {source.maxSimilarity}%
          </p>
        </div>

        {/* Overlap percentage pill */}
        <span
          className="flex-shrink-0 text-xs font-bold px-2.5 py-1 rounded-full text-white"
          style={{ backgroundColor: source.color.bg }}
        >
          {source.overlapPercent}%
        </span>
      </div>

      {/* Overlap progress bar */}
      <div className="mx-4 mb-3">
        <div className="w-full bg-slate-200 dark:bg-zinc-700 rounded-full h-1.5 overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: source.color.bg }}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(source.overlapPercent, 100)}%` }}
            transition={{ duration: 0.6, ease: "easeOut", delay: index * 0.05 }}
          />
        </div>
      </div>
    </motion.div>
  );
}

// ── Default Overview List ────────────────────────────────────────

function OverviewList({ sources }: { sources: AggregatedSource[] }) {
  return (
    <motion.div
      key="overview"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="flex flex-col h-full"
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-zinc-800/50">
        <LayoutList className="w-4 h-4 text-blue-600 dark:text-blue-400" />
        <span className="text-sm font-bold text-slate-800 dark:text-zinc-100">
          Match Overview
        </span>
        <span className="ml-auto text-xs text-slate-500 dark:text-zinc-400">
          {sources.length} source{sources.length !== 1 && "s"}
        </span>
      </div>

      {/* Sources */}
      <div className="flex-1 overflow-y-auto">
        {sources.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <ExternalLink className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-zinc-600" />
            <p className="text-sm text-slate-400 dark:text-zinc-500">
              No matching sources found.
            </p>
          </div>
        ) : (
          sources.map((src, i) => (
            <SourceRow key={src.index} source={src} index={i} />
          ))
        )}
      </div>
    </motion.div>
  );
}

// ── Main Component ───────────────────────────────────────────────

export default function MatchOverview({
  sources,
  activeMatch,
  onClearMatch,
}: MatchOverviewProps) {
  // Resolve which source the active match belongs to
  const activeSource = activeMatch
    ? sources.find((s) => s.filename === activeMatch.source_file)
    : undefined;

  return (
    <aside className="w-full h-full flex flex-col bg-white dark:bg-zinc-900 border-l border-slate-200 dark:border-white/10 overflow-hidden">
      <AnimatePresence mode="wait">
        {activeMatch ? (
          <SideBySideView
            match={activeMatch}
            source={activeSource}
            onBack={onClearMatch}
          />
        ) : (
          <OverviewList sources={sources} />
        )}
      </AnimatePresence>
    </aside>
  );
}
