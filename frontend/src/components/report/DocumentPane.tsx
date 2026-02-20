import type { PlagiarismReport, SentenceMatch } from "../../types";
import HighlightedSentence from "./HighlightedSentence";

interface Props {
  report: PlagiarismReport;
  activeMatch: SentenceMatch | null;
  onSelectMatch: (m: SentenceMatch) => void;
}

export default function DocumentPane({
  report,
  activeMatch,
  onSelectMatch,
}: Props) {
  return (
    <div className="p-5 overflow-y-auto h-full space-y-6">
      {report.pages.map((page) => (
        <section key={page.page}>
          <h3 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-2">
            Page {page.page}{" "}
            <span className="text-slate-300 dark:text-slate-600 font-normal">
              &mdash; {page.flagged_sentences}/{page.total_sentences} flagged
            </span>
          </h3>

          <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {page.matches.length === 0 ? (
              <p className="text-slate-400 dark:text-slate-500 italic">
                No significant similarities found on this page.
              </p>
            ) : (
              page.matches.map((match, idx) => (
                <span key={`${page.page}-${idx}`}>
                  <HighlightedSentence
                    match={match}
                    isActive={
                      activeMatch?.test_sentence === match.test_sentence &&
                      activeMatch?.source_file === match.source_file
                    }
                    onClick={() => onSelectMatch(match)}
                  />{" "}
                </span>
              ))
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
