import { useState, useMemo, useCallback } from "react";
import {
  FileText,
  LayoutList,
  AlignLeft,
  ChevronDown,
} from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import { SOURCE_COLORS, type AggregatedSource } from "./ReportViewer";
import MatchOverview from "./MatchOverview";
import TextOnlyView from "./TextOnlyView";
import DocumentView from "./DocumentView";

// ── Types ────────────────────────────────────────────────────────

type ViewMode = "textView" | "documentView";

interface ResultsDashboardProps {
  report: PlagiarismReport;
  /** Raw extracted text of the uploaded document (used by text-only view). */
  rawText?: string;
  /** Original uploaded PDF file (used by document view for rendering). */
  pdfFile?: File | Blob | string | null;
}

// ── Helpers ──────────────────────────────────────────────────────

function similarityColor(percent: number): string {
  if (percent >= 75) return "text-red-600 dark:text-red-400";
  if (percent >= 50) return "text-orange-500 dark:text-orange-400";
  if (percent >= 25) return "text-yellow-600 dark:text-yellow-400";
  return "text-green-600 dark:text-green-400";
}

function similarityRingColor(percent: number): string {
  if (percent >= 75) return "border-red-500";
  if (percent >= 50) return "border-orange-500";
  if (percent >= 25) return "border-yellow-500";
  return "border-green-500";
}

function aggregateSources(report: PlagiarismReport): AggregatedSource[] {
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
}

// ── Similarity Index Badge ───────────────────────────────────────

function SimilarityBadge({ percent }: { percent: number }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className={`
          relative flex items-center justify-center w-14 h-14 rounded-full
          border-4 ${similarityRingColor(percent)}
          bg-white dark:bg-zinc-900
        `}
      >
        <span className={`text-lg font-bold ${similarityColor(percent)}`}>
          {percent}%
        </span>
      </div>
      <div className="flex flex-col">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          Similarity Index
        </span>
        <span className={`text-sm font-semibold ${similarityColor(percent)}`}>
          {percent >= 75
            ? "High"
            : percent >= 50
              ? "Moderate"
              : percent >= 25
                ? "Low"
                : "Very Low"}
        </span>
      </div>
    </div>
  );
}

// ── View Toggle Button ───────────────────────────────────────────

function ViewToggle({
  view,
  onToggle,
}: {
  view: ViewMode;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="
        inline-flex items-center gap-2 px-4 py-2 rounded-lg
        bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700
        text-sm font-medium text-slate-700 dark:text-zinc-200
        transition-colors
      "
    >
      {view === "textView" ? (
        <>
          <AlignLeft className="w-4 h-4" />
          <span>Text View</span>
        </>
      ) : (
        <>
          <LayoutList className="w-4 h-4" />
          <span>Document View</span>
        </>
      )}
      <ChevronDown className="w-3.5 h-3.5 ml-1 opacity-60" />
    </button>
  );
}

// ── Top Navigation Bar ───────────────────────────────────────────

function TopBar({
  report,
  view,
  onToggle,
}: {
  report: PlagiarismReport;
  view: ViewMode;
  onToggle: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-3 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-white/10 shadow-sm">
      {/* Left: similarity badge */}
      <SimilarityBadge percent={report.overall_plagiarism_percent} />

      {/* Center: document name */}
      <div className="hidden md:flex items-center gap-2 text-sm text-slate-600 dark:text-zinc-300">
        <FileText className="w-4 h-4" />
        <span className="font-semibold truncate max-w-xs">
          {report.document_name}
        </span>
      </div>

      {/* Right: view toggle */}
      <ViewToggle view={view} onToggle={onToggle} />
    </header>
  );
}

// ── Document Content Area ────────────────────────────────────────

function DocumentContent({
  report,
  sources,
  view,
  rawText,
  pdfFile,
  onSelectMatch,
  activeMatch,
}: {
  report: PlagiarismReport;
  sources: AggregatedSource[];
  view: ViewMode;
  rawText: string;
  pdfFile: File | Blob | string | null;
  onSelectMatch: (m: SentenceMatch) => void;
  activeMatch: SentenceMatch | null;
}) {
  const sourceIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    sources.forEach((s) => map.set(s.filename, s.index));
    return map;
  }, [sources]);

  if (view === "textView") {
    return (
      <TextOnlyView
        rawText={rawText}
        pages={report.pages}
        sourceIndexMap={sourceIndexMap}
        onSelectMatch={onSelectMatch}
        activeMatch={activeMatch}
      />
    );
  }

  // documentView — PDF rendering with highlight overlays
  return (
    <DocumentView
      pdfFile={pdfFile}
      report={report}
      sourceIndexMap={sourceIndexMap}
      onSelectMatch={onSelectMatch}
      activeMatch={activeMatch}
    />
  );
}

// ── Main Dashboard Component ─────────────────────────────────────

export default function ResultsDashboard({ report, rawText, pdfFile }: ResultsDashboardProps) {
  const [view, setView] = useState<ViewMode>("textView");
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);

  const sources = useMemo(() => aggregateSources(report), [report]);

  const toggleView = () =>
    setView((prev) => (prev === "textView" ? "documentView" : "textView"));

  const handleSelectMatch = useCallback((m: SentenceMatch) => {
    setActiveMatch(m);
  }, []);

  const handleClearMatch = useCallback(() => {
    setActiveMatch(null);
  }, []);

  // When no raw text is supplied, reconstruct it from sentences in the report
  const documentText = useMemo(() => {
    if (rawText) return rawText;
    return report.pages
      .map((p) => p.matches.map((m) => m.test_sentence).join(" "))
      .join("\n\n");
  }, [rawText, report.pages]);

  return (
    <div className="flex flex-col h-screen bg-slate-100 dark:bg-[#09090b]">
      {/* ── Top navigation bar ──────────────────────────────── */}
      <TopBar report={report} view={view} onToggle={toggleView} />

      {/* ── Body: document + sidebar ────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: document content (75%) */}
        <main className="flex-1 flex flex-col min-w-0">
          <DocumentContent
            report={report}
            sources={sources}
            view={view}
            rawText={documentText}
            pdfFile={pdfFile ?? null}
            onSelectMatch={handleSelectMatch}
            activeMatch={activeMatch}
          />
        </main>

        {/* Right: match overview sidebar (25%) */}
        <div className="hidden lg:block w-1/4 min-w-[280px] max-w-[400px]">
          <MatchOverview
            sources={sources}
            activeMatch={activeMatch}
            onClearMatch={handleClearMatch}
          />
        </div>
      </div>
    </div>
  );
}
