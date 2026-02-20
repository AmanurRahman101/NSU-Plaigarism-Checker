import { useState } from "react";
import type { PlagiarismReport, SentenceMatch } from "../../types";
import SummaryBanner from "./SummaryBanner";
import DocumentPane from "./DocumentPane";
import SourcePane from "./SourcePane";

interface Props {
  report: PlagiarismReport;
}

export default function ReportViewer({ report }: Props) {
  const [activeMatch, setActiveMatch] = useState<SentenceMatch | null>(null);

  return (
    <div className="space-y-4">
      <SummaryBanner report={report} />

      {/* Legend */}
      <div className="flex flex-wrap gap-3 sm:gap-4 text-xs px-1 text-slate-600 dark:text-slate-300">
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded bg-red-400" /> Direct
          Copy (90%+)
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded bg-orange-400" /> High
          (70-89%)
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded bg-yellow-400" />{" "}
          Moderate (50-69%)
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded bg-blue-400" /> Low
          (30-49%)
        </span>
      </div>

      {/* Split pane */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 min-h-[400px] lg:min-h-[500px]">
        {/* Document pane – 3/5 width on desktop */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow overflow-hidden">
          <DocumentPane
            report={report}
            activeMatch={activeMatch}
            onSelectMatch={setActiveMatch}
          />
        </div>

        {/* Source pane – 2/5 width on desktop, full width on mobile */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow overflow-hidden lg:sticky lg:top-4 lg:self-start lg:max-h-[80vh]">
          <SourcePane match={activeMatch} />
        </div>
      </div>
    </div>
  );
}
