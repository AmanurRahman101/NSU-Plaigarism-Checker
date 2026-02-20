import type { SentenceMatch } from "../../types";

interface Props {
  match: SentenceMatch | null;
}

export default function SourcePane({ match }: Props) {
  if (!match) {
    return (
      <div className="flex items-center justify-center h-full text-slate-400 text-sm italic p-6">
        Click a highlighted sentence to see its source.
      </div>
    );
  }

  const labelColors: Record<string, string> = {
    DIRECT_COPY: "bg-red-100 text-red-700",
    HIGH_SIMILARITY: "bg-orange-100 text-orange-700",
    MODERATE_SIMILARITY: "bg-yellow-100 text-yellow-700",
    LOW_SIMILARITY: "bg-blue-100 text-blue-700",
  };

  return (
    <div className="p-5 space-y-4 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between">
        <span
          className={`text-xs font-semibold px-2 py-1 rounded ${labelColors[match.label] ?? "bg-slate-100 text-slate-600"}`}
        >
          {match.label.replace(/_/g, " ")}
        </span>
        <span className="text-lg font-bold text-slate-800">
          {match.similarity}%
        </span>
      </div>

      {/* Source info */}
      <div className="text-xs text-slate-500">
        Source: <span className="font-medium text-slate-700">{match.source_file}</span>{" "}
        &middot; Page {match.source_page}
      </div>

      {/* Matched sentence */}
      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
          Your Text
        </h4>
        <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3 border border-slate-200 leading-relaxed">
          {match.test_sentence}
        </p>
      </div>

      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">
          Matched Source
        </h4>
        <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3 border border-slate-200 leading-relaxed">
          {match.source_text}
        </p>
      </div>

      {/* AI explanation */}
      {match.ai_explanation && (
        <div>
          <h4 className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-1">
            AI Explanation
          </h4>
          <pre className="text-xs text-slate-600 bg-purple-50 rounded-lg p-3 border border-purple-200 whitespace-pre-wrap font-sans leading-relaxed">
            {match.ai_explanation}
          </pre>
        </div>
      )}
    </div>
  );
}
