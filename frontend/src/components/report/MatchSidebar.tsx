import { Filter, Settings } from "lucide-react";

// ── MatchItem ────────────────────────────────────────────────────

interface MatchItemProps {
  number: number;
  /** Tailwind text color class, e.g. "text-red-500" */
  color: string;
  title: string;
  url: string;
  percentage: string;
}

function MatchItem({ number, color, title, url, percentage }: MatchItemProps) {
  return (
    <div className="flex items-center px-3 py-2.5 border-b border-[#d5d5d5] hover:bg-[#e4e4e4] cursor-pointer transition-colors">
      {/* Left: large colored number */}
      <span className={`text-xl font-extrabold leading-none ${color} w-[28px] text-center flex-shrink-0`}>
        {number}
      </span>

      {/* Middle: title + url */}
      <div className="flex-1 min-w-0 ml-2">
        <p className="text-[12px] font-semibold text-black truncate">{title}</p>
        <p className={`text-[11px] truncate ${color}`}>{url}</p>
      </div>

      {/* Right: percentage — plain text, no progress bar */}
      <span className="text-base font-bold text-gray-800 whitespace-nowrap ml-2 flex-shrink-0">
        {percentage}
      </span>
    </div>
  );
}

// ── Dummy data ───────────────────────────────────────────────────

const DUMMY_ITEMS: MatchItemProps[] = [
  {
    number: 1,
    color: "text-red-500",
    title: "Internet  923 words",
    url: "hdl.handle.net",
    percentage: "5%",
  },
  {
    number: 2,
    color: "text-purple-500",
    title: "Publication  412 words",
    url: "arxiv.org",
    percentage: "3%",
  },
  {
    number: 3,
    color: "text-green-600",
    title: "Student Paper  187 words",
    url: "submitted-works.edu",
    percentage: "1%",
  },
];

// ── MatchSidebar ─────────────────────────────────────────────────

export default function MatchSidebar() {
  return (
    <div className="flex flex-col h-full w-full border-l border-gray-300">
      {/* ── Header — zero border radius ──────────────────── */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#1a365d] flex-shrink-0">
        <h2 className="text-[13px] font-bold text-white tracking-wide">
          Match Overview
        </h2>
        <div className="flex items-center gap-2">
          <button className="text-white/70 hover:text-white transition-colors">
            <Filter className="w-3.5 h-3.5" />
          </button>
          <button className="text-white/70 hover:text-white transition-colors">
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ── Scrollable match list — no gaps between items ── */}
      <div className="flex-1 overflow-y-auto bg-[#f0f0f0]">
        {DUMMY_ITEMS.map((item) => (
          <MatchItem key={item.number} {...item} />
        ))}
      </div>
    </div>
  );
}
