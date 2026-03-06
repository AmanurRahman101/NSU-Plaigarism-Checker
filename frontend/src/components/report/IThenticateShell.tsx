import { useState, useMemo, useCallback } from "react";
import {
  FileText,
  AlignLeft,
  LayoutList,
  Layers,
  Hash,
  ChevronDown,
} from "lucide-react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import { SOURCE_COLORS, type AggregatedSource } from "./ReportViewer";
import DocumentViewer from "./DocumentViewer";
import TextOnlyReport from "./TextOnlyReport";

// ── Types ────────────────────────────────────────────────────────

type ViewMode = "document" | "text";

interface IThenticateShellProps {
  report: PlagiarismReport;
  /** Raw extracted text of the uploaded document (used by text view). */
  rawText?: string;
  /** Original uploaded PDF file (used by document view for rendering). */
  pdfFile?: File | Blob | string | null;
}

// ── Helpers ──────────────────────────────────────────────────────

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
    .sort(
      (a, b) =>
        b.maxSimilarity - a.maxSimilarity || b.matchCount - a.matchCount,
    );

  return sorted.map(
    (s, i): AggregatedSource => ({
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
    }),
  );
}

function similarityBadgeColor(percent: number): string {
  if (percent >= 75) return "text-red-500";
  if (percent >= 50) return "text-orange-400";
  if (percent >= 25) return "text-yellow-400";
  return "text-emerald-400";
}

function totalMatchCount(report: PlagiarismReport): number {
  return report.pages.reduce((sum, p) => sum + p.flagged_sentences, 0);
}

// ── iThenticate-style Header ─────────────────────────────────────

function ShellHeader({
  report,
  sourceCount,
  matchCount,
  viewMode,
  onToggleView,
}: {
  report: PlagiarismReport;
  sourceCount: number;
  matchCount: number;
  viewMode: ViewMode;
  onToggleView: () => void;
}) {
  const wordEstimate = report.total_sentences * 15; // rough estimate

  return (
    <header className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-200 flex-shrink-0">
      {/* ── Left: Logo ───────────────────────────────────── */}
      <div className="flex items-center gap-3 min-w-[160px]">
        <div className="flex items-baseline gap-0.5 select-none">
          <span className="text-lg font-extrabold tracking-tight text-teal-700">
            i
          </span>
          <span className="text-lg font-extrabold tracking-tight text-slate-800">
            Thenticate
          </span>
        </div>

        {/* View toggle */}
        <div className="hidden sm:flex items-center ml-3 border-l border-slate-200 pl-3">
          <button
            onClick={onToggleView}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold
              bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
          >
            {viewMode === "document" ? (
              <>
                <LayoutList className="w-3.5 h-3.5" />
                Document
              </>
            ) : (
              <>
                <AlignLeft className="w-3.5 h-3.5" />
                Text Only
              </>
            )}
            <ChevronDown className="w-3 h-3 opacity-50" />
          </button>
        </div>
      </div>

      {/* ── Center: Document info ─────────────────────────── */}
      <div className="flex-1 flex flex-col items-center min-w-0 px-4">
        <div className="flex items-center gap-1.5 max-w-md">
          <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <span className="text-sm font-bold text-slate-800 truncate">
            {report.document_name}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <Hash className="w-3 h-3" />
            {wordEstimate.toLocaleString()} words
          </span>
          <span className="text-slate-300">•</span>
          <span>{matchCount} matches</span>
          <span className="text-slate-300">•</span>
          <span className="flex items-center gap-1">
            <Layers className="w-3 h-3" />
            {sourceCount} sources
          </span>
        </div>
      </div>

      {/* ── Right: Similarity Index ──────────────────────── */}
      <div className="flex items-center gap-2 min-w-[120px] justify-end">
        <div className="text-right">
          <div
            className={`text-3xl font-black leading-none tabular-nums ${similarityBadgeColor(report.overall_plagiarism_percent)}`}
          >
            {report.overall_plagiarism_percent}%
          </div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5">
            Similarity Index
          </div>
        </div>
      </div>
    </header>
  );
}

// ── Main Shell ───────────────────────────────────────────────────

export default function IThenticateShell({
  report,
  rawText,
}: IThenticateShellProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("document");
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);

  const sources = useMemo(() => aggregateSources(report), [report]);
  const matchCount = useMemo(() => totalMatchCount(report), [report]);

  const toggleView = useCallback(
    () => setViewMode((v) => (v === "document" ? "text" : "document")),
    [],
  );

  const handleSelectMatch = useCallback((m: SentenceMatch) => {
    setActiveMatch(m);
  }, []);

  const handleClearMatch = useCallback(() => {
    setActiveMatch(null);
  }, []);

  const documentText = useMemo(() => {
    if (rawText) return rawText;
    return report.pages
      .map((p) => p.matches.map((m) => m.test_sentence).join(" "))
      .join("\n\n");
  }, [rawText, report.pages]);

  return (
    /* ── Dark teal/green full-screen background ─────────── */
    <div className="min-h-screen w-full bg-teal-900 flex items-start justify-center py-6 px-4">
      {/* ── White "browser window" container ──────────────── */}
      <div className="w-full max-w-[1440px] bg-white rounded-xl shadow-2xl shadow-black/30 flex flex-col overflow-hidden"
        style={{ height: "calc(100vh - 48px)" }}
      >
        {/* ── Top Bar (iThenticate header) ────────────────── */}
        <ShellHeader
          report={report}
          sourceCount={sources.length}
          matchCount={matchCount}
          viewMode={viewMode}
          onToggleView={toggleView}
        />

        {/* ── Body: content + sidebar ────────────────────── */}
        {viewMode === "document" ? (
          <DocumentViewer
            report={report}
            sources={sources}
            activeMatch={activeMatch}
            onSelectMatch={handleSelectMatch}
            onClearMatch={handleClearMatch}
            setViewMode={setViewMode}
            rawText={documentText}
          />
        ) : (
          <TextOnlyReport setViewMode={setViewMode} />
        )}
      </div>
    </div>
  );
}
