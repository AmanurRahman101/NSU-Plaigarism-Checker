import { useMemo, type ReactNode } from "react";
import type { SentenceMatch, PageResult } from "../../types";
import { SOURCE_COLORS, type SourceColor } from "./ReportViewer";

// ── Props ────────────────────────────────────────────────────────

interface TextOnlyViewProps {
  /** Raw full text of the document, or per-page raw text chunks. */
  rawText: string;
  /** All page results from the report (carries the match data). */
  pages: PageResult[];
  /** Map of source_file → 1-based source index (drives color assignment). */
  sourceIndexMap: Map<string, number>;
  /** Fired when a user clicks a highlighted match. */
  onSelectMatch: (match: SentenceMatch) => void;
  /** The currently active match (used for visual "selected" ring). */
  activeMatch?: SentenceMatch | null;
}

// ── Utility: build a lookup from source index to color ───────────

function colorForSourceIndex(srcIdx: number): SourceColor {
  return SOURCE_COLORS[(srcIdx - 1) % SOURCE_COLORS.length];
}

// ── Utility: highlight matched sentences inside raw text ─────────
//
// Scans `text` for every matched sentence, splitting the text into
// an array of { text, match? } segments.  Segments that correspond
// to a SentenceMatch carry the match object so we can render a
// clickable <mark>.
//
// Algorithm:
//   1. Collect all matches across all pages.
//   2. For each match, find its position in the raw text.
//   3. Sort found positions by start index.
//   4. Walk through the text, emitting plain segments between matches
//      and highlighted segments for each match.

interface TextSegment {
  text: string;
  match?: SentenceMatch;
}

function buildSegments(
  rawText: string,
  pages: PageResult[],
): TextSegment[] {
  // Collect every match with its position in the raw text
  const positioned: { start: number; end: number; match: SentenceMatch }[] = [];
  const usedRanges = new Set<string>(); // avoid duplicate overlapping spans

  for (const page of pages) {
    for (const m of page.matches) {
      const needle = m.test_sentence;
      if (!needle) continue;

      // Find the occurrence in the raw text.
      // If the same sentence appears multiple times, search from after
      // the last found position for that sentence to distribute highlights.
      let searchFrom = 0;
      const rangeKey = (s: number, e: number) => `${s}:${e}`;

      // Find the next non-used occurrence
      let idx = rawText.indexOf(needle, searchFrom);
      while (idx !== -1) {
        const end = idx + needle.length;
        const key = rangeKey(idx, end);
        if (!usedRanges.has(key)) {
          usedRanges.add(key);
          positioned.push({ start: idx, end, match: m });
          break;
        }
        idx = rawText.indexOf(needle, idx + 1);
      }
    }
  }

  // Sort by start position; if tie, longer span first
  positioned.sort((a, b) => a.start - b.start || b.end - a.end);

  // Remove overlapping ranges — keep the first (highest-priority) span
  const merged: typeof positioned = [];
  let lastEnd = 0;
  for (const p of positioned) {
    if (p.start < lastEnd) continue; // overlaps with a previous span
    merged.push(p);
    lastEnd = p.end;
  }

  // Build segments
  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const { start, end, match } of merged) {
    // Plain text before this match
    if (start > cursor) {
      segments.push({ text: rawText.slice(cursor, start) });
    }
    // Highlighted match
    segments.push({ text: rawText.slice(start, end), match });
    cursor = end;
  }

  // Trailing plain text
  if (cursor < rawText.length) {
    segments.push({ text: rawText.slice(cursor) });
  }

  return segments;
}

// ── Render helper: turns segments into React nodes ───────────────

function renderSegments(
  segments: TextSegment[],
  sourceIndexMap: Map<string, number>,
  onSelectMatch: (m: SentenceMatch) => void,
  activeMatch?: SentenceMatch | null,
): ReactNode[] {
  return segments.map((seg, i) => {
    if (!seg.match) {
      // Plain, unhighlighted text
      return <span key={i}>{seg.text}</span>;
    }

    const m = seg.match;
    const srcIdx = sourceIndexMap.get(m.source_file);
    const color = srcIdx ? colorForSourceIndex(srcIdx) : null;

    const isActive =
      activeMatch &&
      activeMatch.test_sentence === m.test_sentence &&
      activeMatch.source_file === m.source_file;

    return (
      <mark
        key={i}
        role="button"
        tabIndex={0}
        onClick={() => onSelectMatch(m)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectMatch(m);
          }
        }}
        className={`
          relative inline rounded-sm px-[1px] cursor-pointer
          transition-all duration-150
          hover:brightness-90 hover:scale-[1.01]
          focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-500
          ${isActive ? "ring-2 ring-offset-1 ring-blue-500 dark:ring-blue-400" : ""}
        `}
        style={{
          backgroundColor: color ? color.light : "rgba(148,163,184,0.18)",
          borderBottom: `2px solid ${color ? color.border : "rgba(148,163,184,0.5)"}`,
          color: "inherit",
        }}
        title={`${m.similarity}% match — ${m.source_file} (click to compare)`}
      >
        {/* Source index chip — inline, tiny */}
        {color && srcIdx && (
          <span
            className="inline-flex items-center justify-center w-[14px] h-[14px] rounded-sm text-[8px] font-bold text-white mr-[2px] align-middle leading-none"
            style={{ backgroundColor: color.bg }}
          >
            {srcIdx}
          </span>
        )}
        {seg.text}
      </mark>
    );
  });
}

// ── Main Component ───────────────────────────────────────────────

export default function TextOnlyView({
  rawText,
  pages,
  sourceIndexMap,
  onSelectMatch,
  activeMatch,
}: TextOnlyViewProps) {
  const segments = useMemo(
    () => buildSegments(rawText, pages),
    [rawText, pages],
  );

  const nodes = useMemo(
    () => renderSegments(segments, sourceIndexMap, onSelectMatch, activeMatch),
    [segments, sourceIndexMap, onSelectMatch, activeMatch],
  );

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Document body */}
        <div className="text-[15px] leading-[1.8] text-slate-800 dark:text-zinc-100 whitespace-pre-wrap break-words font-[var(--font-sans)]">
          {nodes}
        </div>

        {/* Page markers — subtle separators if the report has multiple pages */}
        {pages.length > 1 && (
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-400 dark:text-zinc-500 text-center">
              {pages.length} pages &middot;{" "}
              {pages.reduce((n, p) => n + p.flagged_sentences, 0)} flagged
              sentences
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
