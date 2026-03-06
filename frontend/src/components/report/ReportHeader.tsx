// ── ReportHeader ─────────────────────────────────────────────────
// Classic iThenticate two-bar header. No rounded corners anywhere.

interface ReportHeaderProps {
  documentName: string;
  wordCount: number;
  matchCount: number;
  sourceCount: number;
  similarityPercent: number;
}

function similarityColor(percent: number): string {
  if (percent >= 75) return "bg-[#c0392b]";
  if (percent >= 50) return "bg-[#e67e22]";
  if (percent >= 25) return "bg-[#f1c40f]";
  return "bg-[#27ae60]";
}

export default function ReportHeader({
  documentName,
  wordCount,
  matchCount,
  sourceCount,
  similarityPercent,
}: ReportHeaderProps) {
  return (
    <div className="flex-shrink-0">
      {/* ── Top stats bar ────────────────────────────────── */}
      <div className="h-6 bg-[#333] flex items-center justify-center">
        <span className="text-[11px] text-white/90 tracking-wide">
          {wordCount.toLocaleString()} words
          <span className="mx-2 text-white/40">•</span>
          {matchCount.toLocaleString()} matches
          <span className="mx-2 text-white/40">•</span>
          {sourceCount.toLocaleString()} sources
        </span>
      </div>

      {/* ── Main header bar ──────────────────────────────── */}
      <div className="h-16 bg-white border-b border-gray-300 flex items-center px-5">
        {/* Left: logo */}
        <div className="flex items-baseline gap-0.5 select-none min-w-[140px]">
          <span className="text-lg font-extrabold tracking-tight text-teal-700">
            i
          </span>
          <span className="text-lg font-extrabold tracking-tight text-gray-800">
            Thenticate
          </span>
        </div>

        {/* Center: document title */}
        <div className="flex-1 flex justify-center min-w-0 px-4">
          <span className="text-sm font-semibold text-gray-700 truncate max-w-[500px]">
            {documentName}
          </span>
        </div>

        {/* Right: similarity index block — strictly rectangular */}
        <div
          className={`flex flex-col items-center justify-center h-14 px-5 min-w-[100px] ${similarityColor(similarityPercent)}`}
        >
          <span className="text-2xl font-black leading-none text-white tabular-nums">
            {similarityPercent}%
          </span>
          <span className="text-[8px] font-bold uppercase tracking-[0.15em] text-white/80 mt-0.5">
            Similarity Index
          </span>
        </div>
      </div>
    </div>
  );
}
