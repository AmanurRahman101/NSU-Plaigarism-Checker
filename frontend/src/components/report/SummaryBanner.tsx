import type { PlagiarismReport } from "../../types";

interface Props {
  report: PlagiarismReport;
}

export default function SummaryBanner({ report }: Props) {
  const pct = report.overall_plagiarism_percent;

  let barColor = "bg-green-500";
  let textColor = "text-green-700 dark:text-green-400";
  let badgeText = "Clean";
  if (pct >= 50) {
    barColor = "bg-red-500";
    textColor = "text-red-700 dark:text-red-400";
    badgeText = "High Plagiarism";
  } else if (pct >= 25) {
    barColor = "bg-yellow-500";
    textColor = "text-yellow-700 dark:text-yellow-400";
    badgeText = "Moderate";
  } else if (pct > 0) {
    barColor = "bg-blue-500";
    textColor = "text-blue-700 dark:text-blue-400";
    badgeText = "Low";
  }

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
            {report.document_name}
          </h2>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {report.total_pages} pages &middot; {report.total_sentences}{" "}
            sentences analysed
          </p>
        </div>
        <span
          className={`text-3xl font-bold ${textColor}`}
        >
          {pct}%
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3 overflow-hidden">
        <div
          className={`${barColor} h-3 rounded-full transition-all duration-700`}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>

      <div className="flex justify-between mt-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Flagged: {report.total_flagged} / {report.total_sentences}
        </span>
        <span className={`font-semibold ${textColor}`}>{badgeText}</span>
      </div>
    </div>
  );
}
