import type { PlagiarismReport, SentenceMatch } from "../../types";
import type { AggregatedSource } from "./ReportViewer";
import MatchSidebar from "./MatchSidebar";

// ── Highlight color map ──────────────────────────────────────────
// Maps a color keyword to Tailwind bg class (30 % opacity) + solid badge bg.
const HIGHLIGHT_COLORS: Record<string, { bg: string; badge: string }> = {
  red:    { bg: "bg-red-200/60",    badge: "bg-red-500" },
  blue:   { bg: "bg-blue-200/60",   badge: "bg-blue-600" },
  green:  { bg: "bg-green-200/60",  badge: "bg-green-600" },
  orange: { bg: "bg-orange-200/60", badge: "bg-orange-500" },
  purple: { bg: "bg-purple-200/60", badge: "bg-purple-600" },
  teal:   { bg: "bg-teal-200/60",   badge: "bg-teal-600" },
  amber:  { bg: "bg-amber-200/60",  badge: "bg-amber-600" },
  slate:  { bg: "bg-slate-200/60",  badge: "bg-slate-600" },
};

const COLOR_KEYS = Object.keys(HIGHLIGHT_COLORS);

// ── Highlight component ──────────────────────────────────────────
// Background highlight with a tiny square floating badge — no rounded corners.

function Highlight({
  matchNum,
  color,
  children,
  onClick,
  active,
}: {
  matchNum: number;
  color: string;
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
}) {
  const scheme = HIGHLIGHT_COLORS[color] ?? HIGHLIGHT_COLORS.red;

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick?.();
      }}
      className={`relative inline cursor-pointer ${scheme.bg} ${active ? "outline outline-2 outline-offset-1 outline-gray-800" : ""}`}
    >
      {/* Tiny square solid-colored badge — absolute positioned */}
      <span
        className={`absolute -top-3 -left-2 inline-flex items-center justify-center
          min-w-[14px] h-[14px] px-[3px] text-[9px] font-bold leading-none
          text-white border border-white/30 select-none ${scheme.badge}`}
      >
        {matchNum}
      </span>
      {children}
    </span>
  );
}

// ── Props ────────────────────────────────────────────────────────

interface DocumentViewerProps {
  report: PlagiarismReport;
  sources: AggregatedSource[];
  activeMatch: SentenceMatch | null;
  onSelectMatch: (m: SentenceMatch) => void;
  onClearMatch: () => void;
  setViewMode: (mode: "document" | "text") => void;
  rawText?: string;
}

// ── Helpers ──────────────────────────────────────────────────────

function buildSourceIndex(sources: AggregatedSource[]): Map<string, number> {
  const m = new Map<string, number>();
  sources.forEach((s) => m.set(s.filename, s.index));
  return m;
}

function allMatches(report: PlagiarismReport): SentenceMatch[] {
  return report.pages.flatMap((p) => p.matches);
}

// ── Component ────────────────────────────────────────────────────

export default function DocumentViewer({
  report,
  sources,
  activeMatch,
  onSelectMatch,
  // onClearMatch reserved for future wiring
  setViewMode,
  rawText,
}: DocumentViewerProps) {
  const sourceIndex = buildSourceIndex(sources);
  const matches = allMatches(report);
  const segments = buildSegments(rawText, matches, sourceIndex);

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* ── Left pane: dark teal background ─────────────── */}
      <div className="flex-[3] overflow-y-auto bg-[#1c3e41]">
        {/* A4-style paper */}
        <div className="w-[850px] min-h-[1100px] bg-white shadow-2xl my-8 mx-auto p-16 leading-relaxed text-[15px] text-gray-800">
          {segments.map((seg, i) =>
            seg.match ? (
              <Highlight
                key={i}
                matchNum={seg.sourceIdx}
                color={COLOR_KEYS[(seg.sourceIdx - 1) % COLOR_KEYS.length]}
                active={
                  activeMatch !== null &&
                  activeMatch.test_sentence === seg.match.test_sentence &&
                  activeMatch.source_file === seg.match.source_file
                }
                onClick={() => onSelectMatch(seg.match!)}
              >
                {seg.text}
              </Highlight>
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
        </div>
      </div>

      {/* ── Right pane: sidebar (25 %) ──────────────────── */}
      <div className="w-1/4 min-w-[280px] max-w-[400px] flex-shrink-0">
        <MatchSidebar />
      </div>

      {/* ── Fixed footer toggle — bottom right ──────────── */}
      <button
        onClick={() => setViewMode("text")}
        className="fixed bottom-0 right-0 z-50 px-5 py-2 bg-[#555] hover:bg-[#444]
          text-white text-xs font-semibold tracking-wide border-t border-l border-gray-400 transition-colors"
      >
        Text-Only Report
      </button>
    </div>
  );
}

// ── Segment builder ──────────────────────────────────────────────

interface Segment {
  text: string;
  match?: SentenceMatch;
  sourceIdx: number; // 1-based; 0 for plain text
}

function buildSegments(
  rawText: string | undefined,
  matches: SentenceMatch[],
  sourceIndex: Map<string, number>,
): Segment[] {
  if (!rawText || matches.length === 0) {
    // No raw text — just render each match as a separate highlighted paragraph
    return matches.map((m) => ({
      text: m.test_sentence,
      match: m,
      sourceIdx: sourceIndex.get(m.source_file) ?? 1,
    }));
  }

  // Build intervals: find each match's position in rawText
  const intervals: { start: number; end: number; match: SentenceMatch }[] = [];

  for (const m of matches) {
    const needle = m.test_sentence;
    let idx = rawText.indexOf(needle);
    if (idx === -1) idx = rawText.toLowerCase().indexOf(needle.toLowerCase());
    if (idx === -1) continue; // skip unfound

    intervals.push({ start: idx, end: idx + needle.length, match: m });
  }

  // Sort by start position, then deduplicate overlaps (keep first)
  intervals.sort((a, b) => a.start - b.start);
  const merged: typeof intervals = [];
  for (const iv of intervals) {
    if (merged.length > 0 && iv.start < merged[merged.length - 1].end) continue;
    merged.push(iv);
  }

  // Walk through rawText and emit segments
  const segs: Segment[] = [];
  let cursor = 0;

  for (const iv of merged) {
    if (iv.start > cursor) {
      segs.push({ text: rawText.slice(cursor, iv.start), sourceIdx: 0 });
    }
    segs.push({
      text: rawText.slice(iv.start, iv.end),
      match: iv.match,
      sourceIdx: sourceIndex.get(iv.match.source_file) ?? 1,
    });
    cursor = iv.end;
  }

  if (cursor < rawText.length) {
    segs.push({ text: rawText.slice(cursor), sourceIdx: 0 });
  }

  return segs;
}
