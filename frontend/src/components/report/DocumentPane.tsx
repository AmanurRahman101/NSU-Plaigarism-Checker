import type { PlagiarismReport, SentenceMatch } from "../../types";
import type { AggregatedSource } from "./ReportViewer";
import HighlightedSentence from "./HighlightedSentence";

interface Props {
  report: PlagiarismReport;
  sources: AggregatedSource[];
  sourceIndexMap: Map<string, number>;
  activeSourceIdx: number | null; // null = show all
  activeMatch: SentenceMatch | null;
  onSelectMatch: (m: SentenceMatch) => void;
}

export default function DocumentPane({
  report,
  sources,
  sourceIndexMap,
  activeSourceIdx,
  activeMatch,
  onSelectMatch,
}: Props) {
  const getSourceColor = (sourceFile: string) => {
    const idx = sourceIndexMap.get(sourceFile);
    if (idx === undefined) return null;
    return sources.find((s) => s.index === idx)?.color ?? null;
  };

  return (
    <div className="p-5 overflow-y-auto h-full space-y-6 flex-1 min-h-0">
      {report.pages.map((page) => (
        <section key={page.page}>
          <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-3">
            Page {page.page}
            <span className="text-slate-300 dark:text-slate-600 font-normal ml-1">
              &mdash; {page.flagged_sentences}/{page.total_sentences} flagged
            </span>
          </h3>

          <div className="text-sm leading-[1.9] text-slate-700 dark:text-slate-200">
            {page.matches.length === 0 ? (
              <p className="text-slate-400 dark:text-slate-500 italic">
                No significant similarities found on this page.
              </p>
            ) : (
              page.matches.map((match, idx) => {
                const srcIdx = sourceIndexMap.get(match.source_file) ?? 0;
                const srcColor = getSourceColor(match.source_file);
                const isDimmed =
                  activeSourceIdx !== null && srcIdx !== activeSourceIdx;

                return (
                  <span key={`${page.page}-${idx}`}>
                    <HighlightedSentence
                      match={match}
                      sourceIndex={srcIdx}
                      sourceColor={srcColor}
                      isActive={
                        activeMatch?.test_sentence === match.test_sentence &&
                        activeMatch?.source_file === match.source_file
                      }
                      isDimmed={isDimmed}
                      onClick={() => onSelectMatch(match)}
                    />{" "}
                  </span>
                );
              })
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
