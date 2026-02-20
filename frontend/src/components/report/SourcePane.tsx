import type { SentenceMatch } from "../../types";

interface Props {
  match: SentenceMatch | null;
}

export default function SourcePane({ match }: Props) {
  if (!match) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400 dark:text-slate-500 text-sm italic p-6">
        Click a highlighted sentence to see its source.
      </div>
    );
  }

  const labelColors: Record<string, string> = {
    DIRECT_COPY: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    HIGH_SIMILARITY: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
    MODERATE_SIMILARITY: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    LOW_SIMILARITY: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  };

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold px-2 py-1 rounded ${labelColors[match.label] ?? "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"}`}
        >
          {match.label.replace(/_/g, " ")}
        </span>
        <span className="text-lg font-bold text-slate-800 dark:text-slate-100">
          {match.similarity}%
        </span>
      </div>

      {/* Source info */}
      <div className="text-xs text-slate-500 dark:text-slate-400">
        Source: <span className="font-medium text-slate-700 dark:text-slate-200">{match.source_file}</span>{" "}
        &middot; Page {match.source_page}
      </div>

      {/* Matched sentence */}
      <div>
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1">
          Your Text
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-200 dark:border-slate-600 leading-relaxed">
          {match.test_sentence}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1">
          Matched Source
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 border border-slate-200 dark:border-slate-600 leading-relaxed">
          {match.source_text}
        </p>
      </div>

      {/* AI explanation */}
      {match.ai_explanation && (
        <div>
          <h4 className="text-xs font-semibold text-purple-600 dark:text-purple-400 uppercase tracking-wide mb-1">
            AI Explanation
          </h4>
          <pre className="text-xs text-slate-600 dark:text-slate-300 bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 border border-purple-200 dark:border-purple-800 whitespace-pre-wrap font-sans leading-relaxed">
            {match.ai_explanation}
          </pre>
        </div>
      )}
    </div>
  );
}
