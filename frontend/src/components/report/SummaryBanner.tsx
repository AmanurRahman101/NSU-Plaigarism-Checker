import { motion } from "framer-motion";
import { FileText, AlertTriangle, CheckCircle2, AlertCircle } from "lucide-react";
import type { PlagiarismReport } from "../../types";

interface Props {
  report: PlagiarismReport;
}

export default function SummaryBanner({ report }: Props) {
  const pct = report.overall_plagiarism_percent;

  const getStatusConfig = () => {
    if (pct >= 50) {
      return {
        barColor: "from-red-500 to-red-600",
        bgColor: "bg-red-50 dark:bg-red-900/20",
        textColor: "text-red-700 dark:text-red-400",
        badgeBg: "bg-red-100 dark:bg-red-900/30",
        badgeText: "High Plagiarism",
        icon: AlertTriangle,
        severity: "high",
      };
    } else if (pct >= 25) {
      return {
        barColor: "from-amber-500 to-amber-600",
        bgColor: "bg-amber-50 dark:bg-amber-900/20",
        textColor: "text-amber-700 dark:text-amber-400",
        badgeBg: "bg-amber-100 dark:bg-amber-900/30",
        badgeText: "Moderate",
        icon: AlertCircle,
        severity: "moderate",
      };
    } else if (pct > 0) {
      return {
        barColor: "from-blue-500 to-blue-600",
        bgColor: "bg-blue-50 dark:bg-blue-900/20",
        textColor: "text-blue-700 dark:text-blue-400",
        badgeBg: "bg-blue-100 dark:bg-blue-900/30",
        badgeText: "Low",
        icon: AlertCircle,
        severity: "low",
      };
    }
    return {
      barColor: "from-emerald-500 to-emerald-600",
      bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
      textColor: "text-emerald-700 dark:text-emerald-400",
      badgeBg: "bg-emerald-100 dark:bg-emerald-900/30",
      badgeText: "Clean",
      icon: CheckCircle2,
      severity: "clean",
    };
  };

  const config = getStatusConfig();
  const StatusIcon = config.icon;

  return (
    <motion.div 
      className="glass rounded-2xl p-6 shadow-lg"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl ${config.bgColor} flex items-center justify-center flex-shrink-0`}>
            <FileText className={`w-6 h-6 ${config.textColor}`} />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 truncate">
              {report.document_name}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {report.total_pages} pages · {report.total_sentences} sentences analyzed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <motion.div 
            className={`px-4 py-2 rounded-xl ${config.badgeBg} flex items-center gap-2`}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <StatusIcon className={`w-4 h-4 ${config.textColor}`} />
            <span className={`text-sm font-semibold ${config.textColor}`}>
              {config.badgeText}
            </span>
          </motion.div>
          <motion.span
            className={`text-4xl font-bold ${config.textColor}`}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.3, type: "spring", stiffness: 300, damping: 20 }}
          >
            {pct}%
          </motion.span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative">
        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-4 overflow-hidden">
          <motion.div
            className={`h-full rounded-full bg-gradient-to-r ${config.barColor} relative`}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(pct, 100)}%` }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
          >
            {/* Shimmer effect */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              animate={{ x: ["-100%", "100%"] }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            />
          </motion.div>
        </div>

        {/* Markers */}
        <div className="flex justify-between mt-2 text-xs text-slate-400">
          <span>0%</span>
          <span>25%</span>
          <span>50%</span>
          <span>75%</span>
          <span>100%</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
        <div className="text-center">
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
            {report.total_flagged}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Flagged Sentences
          </p>
        </div>
        <div className="text-center border-x border-slate-200 dark:border-slate-700">
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
            {report.total_sentences - report.total_flagged}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Clean Sentences
          </p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">
            {report.total_pages}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Total Pages
          </p>
        </div>
      </div>
    </motion.div>
  );
}
