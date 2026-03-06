import { useState, useMemo, useRef } from "react";
import html2pdf from "html2pdf.js";
import type { PlagiarismReport, SentenceMatch, DocumentParagraph } from "../../types";

interface Props {
  report: PlagiarismReport;
  fullDocumentText?: DocumentParagraph[];
}

/* ── Color palette & theme helper ───────────────────────────────── */
const COLOR_PALETTE = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'teal'];

function getColorTheme(color: string): { bg: string; badge: string; text: string; border: string } {
  switch (color) {
    case 'red':
      return { bg: 'bg-red-100', badge: 'bg-red-600', text: 'text-red-600', border: 'border-red-800' };
    case 'orange':
      return { bg: 'bg-orange-100', badge: 'bg-orange-500', text: 'text-orange-600', border: 'border-orange-700' };
    case 'yellow':
      return { bg: 'bg-yellow-100', badge: 'bg-yellow-500', text: 'text-yellow-600', border: 'border-yellow-700' };
    case 'green':
      return { bg: 'bg-green-100', badge: 'bg-green-500', text: 'text-green-600', border: 'border-green-700' };
    case 'blue':
      return { bg: 'bg-blue-100', badge: 'bg-blue-500', text: 'text-blue-600', border: 'border-blue-700' };
    case 'purple':
      return { bg: 'bg-purple-100', badge: 'bg-purple-600', text: 'text-purple-600', border: 'border-purple-800' };
    case 'pink':
      return { bg: 'bg-pink-100', badge: 'bg-pink-500', text: 'text-pink-600', border: 'border-pink-700' };
    case 'teal':
      return { bg: 'bg-teal-100', badge: 'bg-teal-500', text: 'text-teal-600', border: 'border-teal-700' };
    default:
      return { bg: 'bg-gray-100', badge: 'bg-gray-500', text: 'text-gray-600', border: 'border-gray-700' };
  }
}

/* ── Build a flat sequential match list from the report ────────── */
function useAllMatches(report: PlagiarismReport) {
  return useMemo(() => {
    const all: { num: number; match: SentenceMatch }[] = [];
    let counter = 0;
    for (const page of report.pages) {
      for (const m of page.matches) {
        counter++;
        all.push({ num: counter, match: m });
      }
    }
    return all;
  }, [report]);
}

/* ── Aggregate source stats (group matches by source_file) ─────── */
function useSourceStats(allMatches: { num: number; match: SentenceMatch }[], totalWords: number) {
  return useMemo(() => {
    const map = new Map<string, { wordCount: number; matchCount: number }>();
    for (const { match } of allMatches) {
      const wc = match.test_sentence.split(/\s+/).filter(Boolean).length;
      const existing = map.get(match.source_file);
      if (existing) {
        existing.wordCount += wc;
        existing.matchCount += 1;
      } else {
        map.set(match.source_file, { wordCount: wc, matchCount: 1 });
      }
    }
    const sorted = [...map.entries()]
      .sort((a, b) => b[1].wordCount - a[1].wordCount)
      .map(([file, stats], idx) => ({
        num: idx + 1,
        file,
        wordCount: stats.wordCount,
        matchCount: stats.matchCount,
        pct: totalWords > 0 ? Math.round((stats.wordCount / totalWords) * 100) : 0,
      }));
    return sorted;
  }, [allMatches, totalWords]);
}

/* ── Count total words in document ─────────────────────────────── */
function useTotalWords(report: PlagiarismReport) {
  return useMemo(() => {
    let total = 0;
    for (const page of report.pages) {
      for (const m of page.matches) {
        total += m.test_sentence.split(/\s+/).filter(Boolean).length;
      }
    }
    return Math.max(total, 1);
  }, [report]);
}

/* ═══════════════════════════════════════════════════════════════════
   ResultsDashboard — iThenticate-style output interface
   ═══════════════════════════════════════════════════════════════════ */
export default function ResultsDashboard({ report, fullDocumentText }: Props) {
  const [viewMode, setViewMode] = useState<"document" | "text">("document");
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);

  const pct = Math.round(report.overall_plagiarism_percent);
  const allMatches = useAllMatches(report);
  const totalWords = useTotalWords(report);
  const sourceStats = useSourceStats(allMatches, totalWords);

  return (
    <div className="flex flex-col w-full h-[800px] bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm font-sans">

      {/* 1. TOP NAV BAR */}
      <div className="bg-[#2b2b2b] text-[#cccccc] text-[10px] flex justify-between px-4 py-1 flex-shrink-0">
        <span>{report.total_pages} page(s) processed</span>
        <span>
          {totalWords} words &bull; {allMatches.length} matches &bull;{" "}
          {sourceStats.length} sources
        </span>
      </div>

      {/* 2. MAIN HEADER */}
      <div className="bg-white border-b border-gray-400 h-14 flex items-center justify-between px-6 flex-shrink-0 select-none">
        {/* Left — branding */}
        <div className="font-bold text-2xl w-1/4 tracking-tighter">
          <span className="text-blue-600">&#10003;</span> <span className="text-gray-800">NSU_PLAG_CHECK</span>
        </div>

        {/* Center — document title */}
        <div className="text-sm font-semibold w-1/2 text-center text-gray-800 uppercase tracking-wide truncate">
          {report.document_name}
        </div>

        {/* Right — similarity block */}
        <div className="w-1/4 flex justify-end items-center h-full py-2">
          <div className="text-[9px] text-right text-gray-500 mr-3 leading-tight uppercase">
            {report.total_sentences} sentences
            <br />
            {report.total_flagged} flagged
          </div>
          <div className="h-full border-l-2 border-gray-200 pl-4 flex flex-col justify-center items-center">
            <span className="text-3xl font-bold leading-none text-gray-800">
              {pct}%
            </span>
            <span className="text-[7px] text-gray-400 tracking-widest mt-1">
              SIMILAR
            </span>
          </div>
        </div>
      </div>

      {/* 3. WORKSPACE AREA */}
      <div className="flex-1 overflow-hidden p-4 flex justify-center">
        <div className="bg-white w-full max-w-[1400px] h-full border border-gray-200 rounded-xl flex flex-col shadow-sm">

          {/* === VIEW 1: DOCUMENT VIEWER === */}
          {viewMode === "document" && (
            <DocumentView
              report={report}
              allMatches={allMatches}
              sourceStats={sourceStats}
              activeMatch={activeMatch}
              onSelectMatch={setActiveMatch}
              setViewMode={setViewMode}
              fullDocumentText={fullDocumentText}
            />
          )}

          {/* === VIEW 2: TEXT-ONLY REPORT === */}
          {viewMode === "text" && (
            <TextOnlyView
              report={report}
              allMatches={allMatches}
              setViewMode={setViewMode}
              fullDocumentText={fullDocumentText}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Document View — left paper pane + right match sidebar
   ═══════════════════════════════════════════════════════════════════ */
interface SourceStat {
  num: number;
  file: string;
  wordCount: number;
  matchCount: number;
  pct: number;
}

function DocumentView({
  report,
  allMatches,
  sourceStats,
  activeMatch,
  onSelectMatch,
  setViewMode,
  fullDocumentText,
}: {
  report: PlagiarismReport;
  allMatches: { num: number; match: SentenceMatch }[];
  sourceStats: SourceStat[];
  activeMatch: SentenceMatch | null;
  onSelectMatch: (m: SentenceMatch) => void;
  setViewMode: (mode: "document" | "text") => void;
  fullDocumentText?: DocumentParagraph[];
}) {
  const paperRef = useRef<HTMLDivElement>(null);
  const [selectedMatch, setSelectedMatch] = useState<SentenceMatch | null>(null);

  const sourceColorMap = useMemo(() => {
    const map = new Map<string, string>();
    sourceStats.forEach((src) => {
      map.set(src.file, COLOR_PALETTE[(src.num - 1) % COLOR_PALETTE.length]);
    });
    return map;
  }, [sourceStats]);

  const matchMap = useMemo(() => {
    const map = new Map<number, { num: number; match: SentenceMatch }>();
    for (const entry of allMatches) {
      map.set(entry.num, entry);
    }
    return map;
  }, [allMatches]);

  const handleDownloadPDF = () => {
    const element = document.getElementById('report-paper');
    if (!element) return;
    const opt = {
      margin:       0.5,
      filename:     'Plagiarism_Report.pdf',
      image:        { type: 'jpeg' as const, quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'in' as const, format: 'a4', orientation: 'portrait' as const }
    };
    html2pdf().set(opt).from(element).save();
  };

  let matchCounter = 0;

  return (
    <div className="flex flex-1 overflow-hidden bg-[#e5e7eb]">

      {/* Left Pane: The Paper */}
      <div className="flex-1 h-full overflow-hidden relative">
        <div className="h-full overflow-y-auto pb-16">
          <div id="report-paper" ref={paperRef} className="bg-white w-[800px] min-h-[1100px] mx-auto my-8 shadow-md p-16 text-justify leading-loose" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
            {fullDocumentText ? (
              /* ── Full document flow ── */
              <div className="text-sm leading-loose text-gray-800">
                {fullDocumentText.map((para, idx) => {
                  if (para.matchId == null) {
                    return (
                      <p key={`p-${idx}`} className="mb-2">
                        {para.text}
                      </p>
                    );
                  }
                  const entry = matchMap.get(para.matchId);
                  if (!entry) {
                    return (
                      <p key={`p-${idx}`} className="mb-2">
                        {para.text}
                      </p>
                    );
                  }
                  const { num, match: m } = entry;
                  const color = sourceColorMap.get(m.source_file) || 'gray';
                  const theme = getColorTheme(color);
                  const isActive =
                    activeMatch?.test_sentence === m.test_sentence &&
                    activeMatch?.source_file === m.source_file;

                  return (
                    <span key={`p-${idx}`}>
                      <span
                        onClick={() => { onSelectMatch(m); setSelectedMatch(m); }}
                        className={`relative inline cursor-pointer ${theme.bg} ${
                          isActive ? "ring-2 ring-black" : ""
                        }`}
                        title={`${m.similarity.toFixed(1)}% \u2014 ${m.label.replace(/_/g, " ")}`}
                      >
                        <span
                          className={`absolute -top-3 -left-[10px] w-[14px] h-[14px] flex items-center justify-center text-[8px] font-bold text-white border ${theme.badge} ${theme.border} z-10`}
                        >
                          {num}
                        </span>
                        {para.text}
                      </span>{" "}
                    </span>
                  );
                })}
              </div>
            ) : (
              /* ── Legacy per-page match-only rendering ── */
              report.pages.map((page) => (
                <section key={page.page} className="mb-10">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-300 pb-1 mb-3 font-sans">
                    Page {page.page}
                    <span className="font-normal ml-2 text-gray-300">
                      {page.flagged_sentences}/{page.total_sentences} flagged
                    </span>
                  </div>

                  <div className="text-sm leading-loose text-gray-800">
                    {page.matches.length === 0 ? (
                      <p className="text-gray-400 italic text-xs font-sans">
                        No significant similarities found on this page.
                      </p>
                    ) : (
                      page.matches.map((m, idx) => {
                        matchCounter++;
                        const num = matchCounter;
                        const color = sourceColorMap.get(m.source_file) || 'gray';
                        const theme = getColorTheme(color);
                        const isActive =
                          activeMatch?.test_sentence === m.test_sentence &&
                          activeMatch?.source_file === m.source_file;

                        return (
                          <span key={`${page.page}-${idx}`}>
                            <span
                              onClick={() => { onSelectMatch(m); setSelectedMatch(m); }}
                              className={`relative inline cursor-pointer ${theme.bg} ${
                                isActive ? "ring-2 ring-black" : ""
                              }`}
                              title={`${m.similarity.toFixed(1)}% \u2014 ${m.label.replace(/_/g, " ")}`}
                            >
                              <span
                                className={`absolute -top-3 -left-[10px] w-[14px] h-[14px] flex items-center justify-center text-[8px] font-bold text-white border ${theme.badge} ${theme.border} z-10`}
                              >
                                {num}
                              </span>
                              {m.test_sentence}
                            </span>{" "}
                          </span>
                        );
                      })
                    )}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>

        {/* Footer Bar */}
        <div className="absolute bottom-0 right-0 w-full bg-[#e8e8e8] border-t border-gray-400 p-1 flex justify-end space-x-2 z-50">
          <button
            onClick={() => setViewMode("text")}
            className="text-[10px] bg-gray-200 hover:bg-gray-300 border border-gray-400 px-4 py-1 text-gray-700"
          >
            Text-Only Report
          </button>
          <button
            onClick={handleDownloadPDF}
            className="text-[10px] bg-gray-200 hover:bg-gray-300 disabled:opacity-50 border border-gray-400 px-4 py-1 text-gray-700 flex items-center gap-1"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            Download PDF
          </button>
        </div>
      </div>

      {/* Right Pane: Match Sidebar */}
      <div className="w-[300px] h-full border-l border-gray-400 bg-[#f4f4f5] flex flex-col flex-shrink-0">
        <div className="bg-[#1a365d] text-white px-3 py-2 flex justify-between items-center text-sm flex-shrink-0">
          <span>{selectedMatch ? "Match Details" : "Match Overview"}</span>
          <div className="flex space-x-[2px]">
            <div className="w-3 h-2 bg-white opacity-40" />
            <div className="w-3 h-2 bg-white opacity-40" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {selectedMatch ? (
            /* ── Match Details View ── */
            <div className="flex flex-col h-full">
              <button
                onClick={() => setSelectedMatch(null)}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 px-3 py-2 border-b border-gray-300 flex-shrink-0"
              >
                &larr; Back
              </button>
              <div className="p-3 space-y-3 overflow-y-auto">
                {(() => {
                  const color = sourceColorMap.get(selectedMatch.source_file) || 'gray';
                  const theme = getColorTheme(color);
                  return (
                    <>
                      <div>
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Source</div>
                        <div className={`text-sm font-semibold ${theme.text}`}>
                          {selectedMatch.source_file.includes("http") ? "Internet" : "Student Paper"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">File / URL</div>
                        <div className={`text-xs ${theme.text} break-all`}>
                          {selectedMatch.source_file}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Similarity</div>
                        <div className="text-xs text-gray-800">
                          {selectedMatch.similarity.toFixed(1)}% — {selectedMatch.label.replace(/_/g, " ")}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Reference Text</div>
                        <div className={`text-xs leading-relaxed p-2 rounded border ${theme.bg} ${theme.border} text-gray-800`}>
                          {selectedMatch.source_text}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* ── Default Match Overview List ── */
            <>
              {sourceStats.length === 0 ? (
                <div className="flex items-center justify-center h-full text-xs text-gray-400">
                  No matches found.
                </div>
              ) : (
                sourceStats.map((src) => {
                  const color = sourceColorMap.get(src.file) || 'gray';
                  const theme = getColorTheme(color);
                  return (
                    <div
                      key={src.num}
                      className="flex items-center border-b border-gray-300 cursor-pointer hover:bg-gray-100"
                      onClick={() => {
                        const first = allMatches.find(
                          ({ match }) => match.source_file === src.file
                        );
                        if (first) {
                          onSelectMatch(first.match);
                          setSelectedMatch(first.match);
                        }
                      }}
                    >
                      <div className={`text-2xl font-bold ${theme.text} w-6 text-center`}>
                        {src.num}
                      </div>
                      <div className="flex-1 text-[10px] leading-tight min-w-0">
                        <span className="font-bold text-black">
                          {src.file.includes("http") ? "Internet" : "Student Paper"}
                        </span>{" "}
                        {src.wordCount} words
                        <br />
                        <span className={`${theme.text} truncate block`}>
                          {src.file}
                        </span>
                      </div>
                      <div className="text-xl font-normal flex-shrink-0 ml-1">{src.pct}%</div>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Text-Only View — 2-column layout
   ═══════════════════════════════════════════════════════════════════ */
function TextOnlyView({
  report,
  allMatches,
  setViewMode,
  fullDocumentText,
}: {
  report: PlagiarismReport;
  allMatches: { num: number; match: SentenceMatch }[];
  setViewMode: (mode: "document" | "text") => void;
  fullDocumentText?: DocumentParagraph[];
}) {
  const [excluded, setExcluded] = useState<Set<number>>(new Set());

  const toggleExclude = (num: number) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      return next;
    });
  };

  let matchIdx = 0;

  const sourceColorMap = useMemo(() => {
    const map = new Map<string, string>();
    const seen: string[] = [];
    for (const { match } of allMatches) {
      if (!map.has(match.source_file)) {
        seen.push(match.source_file);
        map.set(match.source_file, COLOR_PALETTE[(seen.length - 1) % COLOR_PALETTE.length]);
      }
    }
    return map;
  }, [allMatches]);

  const matchMap = useMemo(() => {
    const map = new Map<number, { num: number; match: SentenceMatch }>();
    for (const entry of allMatches) {
      map.set(entry.num, entry);
    }
    return map;
  }, [allMatches]);

  return (
    <div className="flex flex-col flex-1 bg-white overflow-hidden">

      {/* Text-Only Header & Toggle */}
      <div className="bg-[#f0f0f0] border-b border-gray-300 p-2 flex items-center space-x-4 flex-shrink-0">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold text-gray-700">Mode:</span>
          <select className="text-xs border border-gray-400 p-1 bg-white">
            <option>Similarity Report</option>
          </select>
        </div>
        <button
          onClick={() => setViewMode("document")}
          className="text-[10px] bg-blue-100 hover:bg-blue-200 border border-blue-300 px-3 py-1 text-blue-800"
        >
          Document Viewer
        </button>
      </div>

      {/* Text-Only Columns */}
      <div className="flex flex-1 overflow-hidden p-3 space-x-4 bg-white">

        {/* Left Column: Document Text */}
        <div className="w-[60%] overflow-y-auto pr-3">
          {fullDocumentText ? (
            /* ── Full document flow ── */
            fullDocumentText.map((para, idx) => {
              if (para.matchId == null) {
                return (
                  <p key={`tp-${idx}`} className="text-sm leading-relaxed text-gray-800 mb-2">
                    {para.text}
                  </p>
                );
              }
              const entry = matchMap.get(para.matchId);
              if (!entry) {
                return (
                  <p key={`tp-${idx}`} className="text-sm leading-relaxed text-gray-800 mb-2">
                    {para.text}
                  </p>
                );
              }
              const { num, match: m } = entry;
              const isExcluded = excluded.has(num);
              const color = sourceColorMap.get(m.source_file) || 'gray';
              const theme = getColorTheme(color);

              return isExcluded ? (
                <span
                  key={`tp-${idx}`}
                  className="text-gray-400 line-through text-sm"
                >
                  {para.text}{" "}
                </span>
              ) : (
                <div
                  key={`tp-${idx}`}
                  className={`border ${theme.border} ${theme.bg} p-2 mb-2 relative`}
                >
                  <p className="text-sm leading-relaxed pr-8 text-gray-800">
                    {para.text}
                  </p>
                  <div className={`absolute top-2 right-2 w-5 h-5 border border-gray-400 bg-white flex items-center justify-center text-[9px] font-bold ${theme.text}`}>
                    {num}
                  </div>
                </div>
              );
            })
          ) : (
            /* ── Legacy per-page match-only rendering ── */
            report.pages.map((page) => (
              <div key={page.page} className="mb-4">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                  Page {page.page}
                </div>

                {page.matches.length === 0 ? (
                  <p className="text-gray-400 italic text-xs">
                    No significant similarities on this page.
                  </p>
                ) : (
                  page.matches.map((m, idx) => {
                    matchIdx++;
                    const num = matchIdx;
                    const isExcluded = excluded.has(num);

                    return isExcluded ? (
                      <span
                        key={`${page.page}-${idx}`}
                        className="text-gray-400 line-through text-sm"
                      >
                        {m.test_sentence}{" "}
                      </span>
                    ) : (
                      <div
                        key={`${page.page}-${idx}`}
                        className="border border-gray-200 bg-white p-2 mb-2 relative"
                      >
                        <p className="text-sm leading-relaxed pr-8 text-gray-800">
                          {m.test_sentence}
                        </p>
                        <div className="absolute top-2 right-2 w-5 h-5 border border-gray-400 bg-white flex items-center justify-center text-[9px] font-bold text-gray-600">
                          {num}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ))
          )}
        </div>

        {/* Right Column: Detailed Sources */}
        <div className="w-[40%] overflow-y-auto pl-3 border-l border-gray-200">
          {allMatches.map(({ num, match }) => {
            const wordCount = match.test_sentence
              .split(/\s+/)
              .filter(Boolean).length;
            const simPct = Math.round(match.similarity);
            const isExcluded = excluded.has(num);
            const color = sourceColorMap.get(match.source_file) || 'gray';
            const theme = getColorTheme(color);

            return (
              <div
                key={num}
                className={`border border-gray-300 mb-2 flex bg-white ${
                  isExcluded ? "opacity-40" : ""
                }`}
              >
                <div className="w-8 border-r border-gray-200 flex justify-center items-start pt-1">
                  <div
                    className={`border border-gray-400 w-6 h-6 flex items-center justify-center text-[9px] font-bold ${theme.text}`}
                  >
                    {num}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="bg-gray-100 p-1 text-[10px] font-semibold text-gray-700 border-b border-gray-200 flex justify-between items-center">
                    <span>
                      {wordCount} words / {simPct}%
                    </span>
                    <button
                      onClick={() => toggleExclude(num)}
                      className="text-gray-400 hover:text-red-500 font-bold px-1 text-[11px]"
                      title={isExcluded ? "Re-include source" : "Exclude source"}
                    >
                      &times;
                    </button>
                  </div>
                  <div className="p-1 text-[11px]">
                    <span className="text-blue-600 break-all text-[11px]">
                      {match.source_file}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
