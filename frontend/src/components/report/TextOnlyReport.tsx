import { X, ChevronDown } from "lucide-react";

// ── MatchedBlock ─────────────────────────────────────────────────
// White block with gray border; match number in a small white square on the far right.

function MatchedBlock({
  text,
  matchNumber,
}: {
  text: string;
  matchNumber: number;
}) {
  return (
    <div className="flex items-start bg-white border border-gray-300 px-4 py-3 mb-px">
      <p className="flex-1 text-[13px] text-gray-800 leading-relaxed">{text}</p>
      <span className="flex-shrink-0 ml-3 inline-flex items-center justify-center w-7 h-7 border border-gray-400 bg-white text-[11px] font-bold text-gray-600">
        {matchNumber}
      </span>
    </div>
  );
}

// ── SourceCard ───────────────────────────────────────────────────
// Rectangular card — gray header with stats, white body with URL.

function SourceCard({
  matchNumber,
  wordCount,
  percentage,
  category,
  url,
  onExclude,
}: {
  matchNumber: number;
  wordCount: number;
  percentage: string;
  category: string;
  url: string;
  onExclude?: () => void;
}) {
  return (
    <div className="border border-gray-300 mb-[-1px]">
      {/* Gray header */}
      <div className="flex items-center bg-[#ebebeb] border-b border-gray-300 px-2 py-1.5">
        {/* Match number — small white square */}
        <span className="inline-flex items-center justify-center w-6 h-6 border border-gray-400 bg-white text-[11px] font-bold text-gray-700 flex-shrink-0">
          {matchNumber}
        </span>

        {/* Stats */}
        <span className="flex-1 ml-2 text-[12px] font-semibold text-gray-700">
          {wordCount} words / {percentage} &ndash; {category}
        </span>

        {/* Exclude × */}
        <button
          onClick={onExclude}
          className="text-gray-400 hover:text-red-600 transition-colors flex-shrink-0 ml-1"
          aria-label="Exclude source"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* URL body */}
      <div className="bg-white px-3 py-2">
        <a
          href={`https://${url}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[12px] text-blue-600 hover:underline break-all"
        >
          {url}
        </a>
      </div>
    </div>
  );
}

// ── Dummy data ───────────────────────────────────────────────────

const DUMMY_PARAGRAPHS = [
  {
    text: "The rapid evolution of artificial intelligence has transformed multiple industries, creating new opportunities for automation and data-driven decision making across sectors.",
    isMatch: false,
  },
  {
    text: "Machine learning algorithms can identify patterns in large datasets that would be impossible for humans to detect, enabling predictive analytics and intelligent automation at scale.",
    isMatch: true,
    matchNumber: 28,
  },
  {
    text: "Natural language processing has seen remarkable advances in recent years, with transformer-based architectures achieving state-of-the-art results on benchmark tasks.",
    isMatch: false,
  },
  {
    text: "Deep neural networks with attention mechanisms have revolutionized the field of computer vision, achieving superhuman performance on image classification and object detection tasks.",
    isMatch: true,
    matchNumber: 14,
  },
  {
    text: "Ethical considerations in AI development include fairness, transparency, and accountability, which are crucial for responsible deployment of these powerful technologies in society.",
    isMatch: false,
  },
  {
    text: "Transfer learning has dramatically reduced the amount of labeled data required to train high-performing models, making advanced AI accessible to organizations with limited resources.",
    isMatch: true,
    matchNumber: 7,
  },
];

const DUMMY_SOURCES = [
  {
    matchNumber: 1,
    wordCount: 394,
    percentage: "2%",
    category: "Internet",
    url: "hdl.handle.net/10045/research-paper",
  },
  {
    matchNumber: 2,
    wordCount: 221,
    percentage: "1%",
    category: "Publication",
    url: "arxiv.org/abs/2301.04561",
  },
  {
    matchNumber: 3,
    wordCount: 187,
    percentage: "1%",
    category: "Student Paper",
    url: "submitted-works.university.edu/thesis/2024",
  },
];

// ── TextOnlyReport ───────────────────────────────────────────────

interface TextOnlyReportProps {
  setViewMode: (mode: "document" | "text") => void;
}

export default function TextOnlyReport({ setViewMode }: TextOnlyReportProps) {
  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* ── Sub-header: "Document Viewer" toggle button ── */}
      <div className="flex items-center px-4 py-1.5 bg-white border-b border-gray-300 flex-shrink-0">
        <button
          onClick={() => setViewMode("document")}
          className="inline-flex items-center gap-1 px-3 py-1 bg-[#d0e8f2] hover:bg-[#b8dcea]
            text-[12px] font-semibold text-[#1a5276] border border-[#a8cfdf] transition-colors"
        >
          Document Viewer
          <ChevronDown className="w-3 h-3" />
        </button>
      </div>

      {/* ── Two-pane body: 60 / 40 split ─────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: text blocks (60 %) */}
        <div className="w-[60%] overflow-y-auto bg-white">
          <div className="px-6 py-4">
            {DUMMY_PARAGRAPHS.map((para, i) =>
              para.isMatch ? (
                <MatchedBlock
                  key={i}
                  text={para.text}
                  matchNumber={para.matchNumber!}
                />
              ) : (
                <p key={i} className="text-[13px] text-gray-800 leading-relaxed px-4 py-3 mb-px">
                  {para.text}
                </p>
              ),
            )}
          </div>
        </div>

        {/* Right: source cards (40 %) */}
        <div className="w-[40%] overflow-y-auto bg-[#f5f5f5] border-l border-gray-300">
          <div className="px-4 py-4">
            {DUMMY_SOURCES.map((src) => (
              <SourceCard key={src.matchNumber} {...src} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
