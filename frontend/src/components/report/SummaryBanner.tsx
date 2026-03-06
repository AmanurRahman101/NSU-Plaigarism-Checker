import { motion } from "framer-motion";
import type { PlagiarismReport } from "../../types";

interface Props {
  report: PlagiarismReport;
  totalSources: number;
}

/* ── SVG Donut Chart ──────────────────────────────────────────── */
function DonutChart({
  percent,
  size = 130,
  strokeWidth = 12,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  const center = size / 2;

  const getColor = (pct: number) => {
    if (pct >= 50) return { stroke: "#ef4444", trail: "rgba(239,68,68,0.12)" };
    if (pct >= 25) return { stroke: "#f59e0b", trail: "rgba(245,158,11,0.12)" };
    if (pct > 0)   return { stroke: "#3b82f6", trail: "rgba(59,130,246,0.12)" };
    return { stroke: "#10b981", trail: "rgba(16,185,129,0.12)" };
  };

  const colors = getColor(percent);

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.trail}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          className="text-3xl font-bold text-slate-800 dark:text-zinc-100"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.5, type: "spring", stiffness: 200 }}
        >
          {percent}%
        </motion.span>
        <span className="text-[10px] uppercase tracking-widest text-slate-500 dark:text-zinc-400 font-semibold">
          similarity
        </span>
      </div>
    </div>
  );
}

export default function SummaryBanner({ report, totalSources }: Props) {
  const pct = report.overall_plagiarism_percent;

  const getRiskConfig = () => {
    if (pct >= 50) return {
      label: "High Plagiarism",
      color: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-900/20",
      border: "border-red-200 dark:border-red-800",
    };
    if (pct >= 25) return {
      label: "Moderate Plagiarism",
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-50 dark:bg-amber-900/20",
      border: "border-amber-200 dark:border-amber-800",
    };
    if (pct > 0) return {
      label: "Low Plagiarism",
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-900/20",
      border: "border-blue-200 dark:border-blue-800",
    };
    return {
      label: "Clean",
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      border: "border-emerald-200 dark:border-emerald-800",
    };
  };

  const risk = getRiskConfig();

  return (
    <motion.div
      className="glass rounded-2xl p-6 shadow-lg"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Donut Chart */}
        <DonutChart percent={pct} />

        {/* Document Info */}
        <div className="flex-1 text-center sm:text-left space-y-3">
          <div>
            <h2 className="text-xl font-bold text-slate-800 dark:text-zinc-100 truncate">
              {report.document_name}
            </h2>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              {report.total_pages} pages · {report.total_sentences} sentences analyzed
            </p>
          </div>

          {/* Risk badge + stats */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <motion.span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wide ${risk.color} ${risk.bg} border ${risk.border}`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              {risk.label}
            </motion.span>

            <div className="flex items-center gap-4 text-sm">
              <div>
                <span className="font-bold text-slate-800 dark:text-zinc-100">
                  {report.total_flagged}
                </span>
                <span className="text-slate-500 dark:text-zinc-400 ml-1">flagged</span>
              </div>
              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-700" />
              <div>
                <span className="font-bold text-slate-800 dark:text-zinc-100">
                  {totalSources}
                </span>
                <span className="text-slate-500 dark:text-zinc-400 ml-1">sources</span>
              </div>
              <div className="w-px h-4 bg-slate-200 dark:bg-zinc-700" />
              <div>
                <span className="font-bold text-slate-800 dark:text-zinc-100">
                  {report.total_sentences - report.total_flagged}
                </span>
                <span className="text-slate-500 dark:text-zinc-400 ml-1">clean</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
