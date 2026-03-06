import { useState, useMemo, useRef } from "react";
import html2pdf from "html2pdf.js";
import type { PlagiarismReport, SentenceMatch } from "../../types";

interface Props {
  report: PlagiarismReport;
}

/* ── Color palette & theme helper ───────────────────────────────── */
const COLOR_PALETTE = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "teal"];

function getColorTheme(color: string) {
  switch (color) {
    case "red":
      return { bg: "bg-red-100", badge: "bg-red-600", text: "text-red-600", border: "border-red-800" };
    case "orange":
      return { bg: "bg-orange-100", badge: "bg-orange-500", text: "text-orange-600", border: "border-orange-700" };
    case "yellow":
      return { bg: "bg-yellow-100", badge: "bg-yellow-500", text: "text-yellow-600", border: "border-yellow-700" };
    case "green":
      return { bg: "bg-green-100", badge: "bg-green-500", text: "text-green-600", border: "border-green-700" };
    case "blue":
      return { bg: "bg-blue-100", badge: "bg-blue-500", text: "text-blue-600", border: "border-blue-700" };
    case "purple":
      return { bg: "bg-purple-100", badge: "bg-purple-600", text: "text-purple-600", border: "border-purple-800" };
    case "pink":
      return { bg: "bg-pink-100", badge: "bg-pink-500", text: "text-pink-600", border: "border-pink-700" };
    case "teal":
      return { bg: "bg-teal-100", badge: "bg-teal-500", text: "text-teal-600", border: "border-teal-700" };
    default:
      return { bg: "bg-gray-100", badge: "bg-gray-500", text: "text-gray-600", border: "border-gray-700" };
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
    return [...map.entries()]
      .sort((a, b) => b[1].wordCount - a[1].wordCount)
      .map(([file, stats], idx) => ({
        num: idx + 1,
        file,
        wordCount: stats.wordCount,
        matchCount: stats.matchCount,
        pct: totalWords > 0 ? Math.round((stats.wordCount / totalWords) * 100) : 0,
      }));
  }, [allMatches, totalWords]);
}

/* ── Count total words ─────────────────────────────────────────── */
function useTotalWords(report: PlagiarismReport) {
  return useMemo(() => {
    let total = 0;
    for (const page of report.pages) {
      const sentences = page.all_sentences ?? page.matches.map((m) => m.test_sentence);
      for (const s of sentences) {
        total += s.split(/\s+/).filter(Boolean).length;
      }
    }
    return Math.max(total, 1);
  }, [report]);
}

/* ── Build a lookup: sentence text → match data ────────────────── */
function useMatchLookup(report: PlagiarismReport) {
  return useMemo(() => {
    const map = new Map<string, { num: number; match: SentenceMatch }>();
    let counter = 0;
    for (const page of report.pages) {
      for (const m of page.matches) {
        counter++;
        if (!map.has(m.test_sentence)) {
          map.set(m.test_sentence, { num: counter, match: m });
        }
      }
    }
    return map;
  }, [report]);
}

/* ── Source → color mapping ─────────────────────────────────────── */
function useSourceColorMap(sourceStats: { num: number; file: string }[]) {
  return useMemo(() => {
    const map = new Map<string, string>();
    sourceStats.forEach((src) => {
      map.set(src.file, COLOR_PALETTE[(src.num - 1) % COLOR_PALETTE.length]);
    });
    return map;
  }, [sourceStats]);
}

/* ═══════════════════════════════════════════════════════════════════
   ResultsDashboard
   ═══════════════════════════════════════════════════════════════════ */
export default function ResultsDashboard({ report }: Props) {
  const [viewMode, setViewMode] = useState<"document" | "text">("document");

  const pct = Math.round(report.overall_plagiarism_percent);
  const allMatches = useAllMatches(report);
  const totalWords = useTotalWords(report);
  const sourceStats = useSourceStats(allMatches, totalWords);

  return (
    <div className="flex flex-col w-full bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm font-sans">

      {/* 1. TOP STATS BAR */}
      <div className="bg-gray-50 text-gray-500 text-[11px] flex justify-between px-5 py-1.5 border-b border-gray-200 flex-shrink-0">
        <span>{report.total_pages} page(s) processed</span>
        <span>
          {totalWords} words &bull; {allMatches.length} matches &bull;{" "}
          {sourceStats.length} sources
        </span>
      </div>

      {/* 2. MAIN HEADER */}
      <div className="bg-white border-b border-gray-200 h-14 flex items-center justify-between px-6 flex-shrink-0 select-none">
        {/* Left — branding */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="text-blue-600 text-xl font-bold leading-none">&#10003;</span>
          <span className="text-gray-800 text-lg font-bold whitespace-nowrap">NSU_PLAG_CHECK</span>
        </div>

        {/* Center — document title */}
        <div className="text-sm font-semibold text-gray-700 uppercase tracking-wide truncate px-4 text-center flex-1">
          {report.document_name}
        </div>

        {/* Right — similarity block */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-[9px] text-right text-gray-400 leading-tight uppercase">
            {report.total_sentences} sentences
            <br />
            {report.total_flagged} flagged
          </div>
          <div className="border-l border-gray-200 pl-3 flex flex-col items-center">
            <span className="text-2xl font-bold leading-none text-gray-800">{pct}%</span>
            <span className="text-[7px] text-gray-400 tracking-widest mt-0.5">SIMILAR</span>
          </div>
        </div>
      </div>

      {/* 3. WORKSPACE AREA */}
      <div className="flex-1 overflow-hidden flex justify-center" style={{ minHeight: 600 }}>
        <div className="bg-white w-full h-full flex flex-col">
          {viewMode === "document" && (
            <DocumentView
              report={report}
              allMatches={allMatches}
              sourceStats={sourceStats}
              setViewMode={setViewMode}
            />
          )}
          {viewMode === "text" && (
            <TextOnlyView
              report={report}
              allMatches={allMatches}
              sourceStats={sourceStats}
              setViewMode={setViewMode}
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
function DocumentView({
  report,
  allMatches,
  sourceStats,
  setViewMode,
}: {
  report: PlagiarismReport;
  allMatches: { num: number; match: SentenceMatch }[];
  sourceStats: { num: number; file: string; wordCount: number; matchCount: number; pct: number }[];
  setViewMode: (mode: "document" | "text") => void;
}) {
  const paperRef = useRef<HTMLDivElement>(null);
  const [selectedMatch, setSelectedMatch] = useState<SentenceMatch | null>(null);
  const sourceColorMap = useSourceColorMap(sourceStats);
  const matchLookup = useMatchLookup(report);

  const handleDownloadPDF = () => {
    const element = paperRef.current;
    if (!element) return;

    // Clone into an off-screen container so html2canvas sees full content
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.position = "absolute";
    clone.style.left = "-9999px";
    clone.style.top = "0";
    clone.style.width = `${element.scrollWidth}px`;
    clone.style.overflow = "visible";
    clone.style.height = "auto";
    document.body.appendChild(clone);

    html2pdf()
      .set({
        margin: 0.4,
        filename: `${report.document_name.replace(/\.[^.]+$/, "")}_Plagiarism_Report.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in" as const, format: "a4", orientation: "portrait" as const },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] },
      } as Record<string, unknown>)
      .from(clone)
      .save()
      .then(() => document.body.removeChild(clone))
      .catch(() => {
        if (clone.parentNode) document.body.removeChild(clone);
      });
  };

  return (
    <div className="flex flex-1 overflow-hidden">

      {/* Left Pane: The Paper */}
      <div className="flex-1 h-full overflow-hidden relative bg-gray-100">
        <div className="h-full overflow-y-auto pb-12">
          <div
            ref={paperRef}
            className="bg-white max-w-[800px] min-h-[1100px] mx-auto my-6 shadow-sm border border-gray-200 rounded-lg p-14 text-justify leading-relaxed"
            style={{ fontFamily: "'Times New Roman', Times, serif" }}
          >
            {report.pages.map((page) => {
              const sentences = page.all_sentences?.length
                ? page.all_sentences
                : page.matches.length
                  ? page.matches.map((m) => m.test_sentence)
                  : ["(No extractable text on this page)"];

              return (
                <section key={page.page} className="mb-8">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-200 pb-1 mb-3 font-sans">
                    Page {page.page}
                    <span className="font-normal ml-2 text-gray-300">
                      {page.flagged_sentences}/{page.total_sentences} flagged
                    </span>
                  </div>

                  <div className="text-sm leading-loose text-gray-800">
                    {sentences.map((sentence, idx) => {
                      const entry = matchLookup.get(sentence);

                      if (!entry) {
                        return (
                          <span key={`${page.page}-s-${idx}`}>
                            {sentence}{" "}
                          </span>
                        );
                      }

                      const { num, match: m } = entry;
                      const color = sourceColorMap.get(m.source_file) || "gray";
                      const theme = getColorTheme(color);
                      const isActive =
                        selectedMatch?.test_sentence === m.test_sentence &&
                        selectedMatch?.source_file === m.source_file;

                      return (
                        <span key={`${page.page}-s-${idx}`}>
                          <span
                            onClick={() => setSelectedMatch(m)}
                            className={`relative inline cursor-pointer ${theme.bg} ${
                              isActive ? "ring-2 ring-blue-500" : ""
                            }`}
                            title={`${m.similarity.toFixed(1)}% — ${m.label.replace(/_/g, " ")}`}
                          >
                            <span
                              className={`absolute -top-3 -left-[10px] w-[14px] h-[14px] flex items-center justify-center text-[8px] font-bold text-white border ${theme.badge} ${theme.border} z-10 rounded-sm`}
                            >
                              {num}
                            </span>
                            {sentence}
                          </span>{" "}
                        </span>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {/* Footer Bar */}
        <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-3 py-1.5 flex justify-end space-x-2 z-50">
          <button
            onClick={() => setViewMode("text")}
            className="text-[11px] bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-md px-4 py-1 text-gray-600 transition-colors"
          >
            Text-Only Report
          </button>
          <button
            onClick={handleDownloadPDF}
            className="text-[11px] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md px-4 py-1 text-blue-700 flex items-center gap-1 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
            Download PDF
          </button>
        </div>
      </div>

      {/* Right Pane: Match Sidebar */}
      <div className="w-[300px] h-full border-l border-gray-200 bg-gray-50 flex flex-col flex-shrink-0">
        <div className="bg-gray-800 text-white px-4 py-2.5 flex justify-between items-center text-sm flex-shrink-0">
          <span className="font-medium">{selectedMatch ? "Match Details" : "Match Overview"}</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          {selectedMatch ? (
            <div className="flex flex-col h-full">
              <button
                onClick={() => setSelectedMatch(null)}
                className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 px-4 py-2.5 border-b border-gray-200 flex-shrink-0 font-medium"
              >
                ← Back to overview
              </button>
              <div className="p-4 space-y-4 overflow-y-auto">
                {(() => {
                  const color = sourceColorMap.get(selectedMatch.source_file) || "gray";
                  const theme = getColorTheme(color);
                  return (
                    <>
                      <div>
                        <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-semibold">Source</div>
                        <div className={`text-sm font-semibold ${theme.text}`}>
                          {selectedMatch.source_file.includes("http") ? "Internet Source" : "Reference Document"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-semibold">File</div>
                        <div className={`text-xs ${theme.text} break-all`}>
                          {selectedMatch.source_file}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-semibold">Similarity</div>
                        <div className="text-xs text-gray-700">
                          {selectedMatch.similarity.toFixed(1)}% — {selectedMatch.label.replace(/_/g, " ")}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-semibold">Your Text</div>
                        <div className="text-xs leading-relaxed p-2.5 rounded-lg border border-gray-200 bg-white text-gray-700">
                          {selectedMatch.test_sentence}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 font-semibold">Matched Reference Text</div>
                        <div className={`text-xs leading-relaxed p-2.5 rounded-lg border ${theme.border} ${theme.bg} text-gray-800`}>
                          {selectedMatch.source_text}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          ) : (
            <>
              {sourceStats.length === 0 ? (
                <div className="flex items-center justify-center h-full text-xs text-gray-400">
                  No matches found.
                </div>
              ) : (
                sourceStats.map((src) => {
                  const color = sourceColorMap.get(src.file) || "gray";
                  const theme = getColorTheme(color);
                  return (
                    <div
                      key={src.num}
                      className="flex items-center px-3 py-2.5 border-b border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                      onClick={() => {
                        const first = allMatches.find(({ match }) => match.source_file === src.file);
                        if (first) setSelectedMatch(first.match);
                      }}
                    >
                      <div className={`text-lg font-bold ${theme.text} w-7 text-center shrink-0`}>
                        {src.num}
                      </div>
                      <div className="flex-1 text-[11px] leading-tight min-w-0 ml-1">
                        <span className="font-semibold text-gray-800">
                          {src.file.includes("http") ? "Internet" : "Reference"}
                        </span>{" "}
                        <span className="text-gray-500">{src.wordCount} words</span>
                        <br />
                        <span className={`${theme.text} truncate block text-[10px]`}>
                          {src.file}
                        </span>
                      </div>
                      <div className="text-lg font-semibold text-gray-700 shrink-0 ml-2">{src.pct}%</div>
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
  sourceStats,
  setViewMode,
}: {
  report: PlagiarismReport;
  allMatches: { num: number; match: SentenceMatch }[];
  sourceStats: { num: number; file: string; wordCount: number; matchCount: number; pct: number }[];
  setViewMode: (mode: "document" | "text") => void;
}) {
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const textReportRef = useRef<HTMLDivElement>(null);
  const sourceColorMap = useSourceColorMap(sourceStats);

  const handleDownloadPDF = () => {
    const element = textReportRef.current;
    if (!element) return;

    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.position = "absolute";
    clone.style.left = "-9999px";
    clone.style.top = "0";
    clone.style.width = `${element.scrollWidth}px`;
    clone.style.overflow = "visible";
    clone.style.height = "auto";
    document.body.appendChild(clone);

    html2pdf()
      .set({
        margin: 0.4,
        filename: `${report.document_name.replace(/\.[^.]+$/, "")}_Plagiarism_Report.pdf`,
        image: { type: "jpeg" as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in" as const, format: "a4", orientation: "portrait" as const },
        pagebreak: { mode: ["avoid-all", "css", "legacy"] },
      } as Record<string, unknown>)
      .from(clone)
      .save()
      .then(() => document.body.removeChild(clone))
      .catch(() => {
        if (clone.parentNode) document.body.removeChild(clone);
      });
  };
  const matchLookup = useMatchLookup(report);

  const toggleExclude = (num: number) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else next.add(num);
      return next;
    });
  };

  return (
    <div className="flex flex-col flex-1 bg-white overflow-hidden">

      {/* Text-Only Header & Toggle */}
      <div className="bg-gray-50 border-b border-gray-200 p-2.5 flex items-center space-x-4 flex-shrink-0">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-gray-600">Mode:</span>
          <span className="text-xs text-gray-500 bg-white border border-gray-200 rounded px-2 py-0.5">
            Similarity Report
          </span>
        </div>
        <button
          onClick={() => setViewMode("document")}
          className="text-[11px] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md px-3 py-1 text-blue-700 transition-colors"
        >
          Document Viewer
        </button>
        <button
          onClick={handleDownloadPDF}
          className="text-[11px] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md px-3 py-1 text-blue-700 flex items-center gap-1 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
          Download PDF
        </button>
      </div>

      {/* Text-Only Columns */}
      <div ref={textReportRef} className="flex flex-1 overflow-hidden p-3 space-x-4 bg-white">

        {/* Left Column: Full Document Text */}
        <div className="w-[60%] overflow-y-auto pr-3">
          {report.pages.map((page) => {
            const sentences = page.all_sentences?.length
              ? page.all_sentences
              : page.matches.length
                ? page.matches.map((m) => m.test_sentence)
                : ["(No extractable text on this page)"];

            return (
              <div key={page.page} className="mb-5">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">
                  Page {page.page}
                  <span className="font-normal ml-2 text-gray-300">
                    {page.flagged_sentences}/{page.total_sentences} flagged
                  </span>
                </div>

                <div className="text-sm leading-relaxed text-gray-800">
                  {sentences.map((sentence, idx) => {
                    const entry = matchLookup.get(sentence);

                    if (!entry) {
                      return (
                        <span key={`${page.page}-t-${idx}`}>
                          {sentence}{" "}
                        </span>
                      );
                    }

                    const { num, match: m } = entry;
                    const isExcluded = excluded.has(num);
                    const color = sourceColorMap.get(m.source_file) || "gray";
                    const theme = getColorTheme(color);

                    if (isExcluded) {
                      return (
                        <span key={`${page.page}-t-${idx}`} className="text-gray-400 line-through">
                          {sentence}{" "}
                        </span>
                      );
                    }

                    return (
                      <span key={`${page.page}-t-${idx}`}>
                        <span className={`${theme.bg} px-0.5 rounded-sm`}>
                          {sentence}
                        </span>{" "}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Detailed Sources */}
        <div className="w-[40%] overflow-y-auto pl-3 border-l border-gray-200">
          {allMatches.map(({ num, match }) => {
            const wordCount = match.test_sentence.split(/\s+/).filter(Boolean).length;
            const simPct = Math.round(match.similarity);
            const isExcluded = excluded.has(num);
            const color = sourceColorMap.get(match.source_file) || "gray";
            const theme = getColorTheme(color);

            return (
              <div
                key={num}
                className={`border border-gray-200 rounded-lg mb-2 flex bg-white overflow-hidden ${
                  isExcluded ? "opacity-40" : ""
                }`}
              >
                <div className="w-8 border-r border-gray-100 flex justify-center items-start pt-2 shrink-0">
                  <div className={`w-5 h-5 flex items-center justify-center text-[9px] font-bold ${theme.text}`}>
                    {num}
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="bg-gray-50 px-2 py-1 text-[10px] font-semibold text-gray-600 border-b border-gray-100 flex justify-between items-center">
                    <span>{wordCount} words / {simPct}%</span>
                    <button
                      onClick={() => toggleExclude(num)}
                      className="text-gray-400 hover:text-red-500 font-bold px-1 text-[11px]"
                      title={isExcluded ? "Re-include source" : "Exclude source"}
                    >
                      &times;
                    </button>
                  </div>
                  <div className="px-2 py-1 text-[11px]">
                    <span className={`${theme.text} break-all text-[11px]`}>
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
