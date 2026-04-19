import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  FileSearch, 
  FolderOpen, 
  History, 
  Settings, 
  ArrowUpRight, 
  Clock,
  FileText,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  AlertTriangle
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import UploadQueuePanel from "../components/upload/UploadQueuePanel";
import api from "../api/client";
import type { CheckHistoryItem, JobSummaryResponse } from "../types";
import { SkeletonStatBar, SkeletonHistoryRow } from "../components/ui/SkeletonCard";
import { getCheckProgressDocumentLabel } from "../utils/checkJobLabel";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
};

export default function Dashboard() {
  const { fullName, isAdmin } = useAuth();
  const [allChecks, setAllChecks] = useState<CheckHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobSummary, setJobSummary] = useState<JobSummaryResponse | null>(null);

  useEffect(() => {
    api
      .get<CheckHistoryItem[]>("/check/history")
      .then(({ data }) => setAllChecks(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let timeoutId: number;
    let isMounted = true;

    const fetchSummary = async () => {
      try {
        const { data } = await api.get<JobSummaryResponse>("/check/jobs/summary");
        if (isMounted) {
          setJobSummary(data);
          
          if (data.running_job || data.queued_count > 0) {
            timeoutId = window.setTimeout(fetchSummary, 3000);
          }
        }
      } catch (err) {
        // Handle error silently
      }
    };
    
    fetchSummary();

    return () => {
      isMounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const handleCancelJob = async (jobId: string) => {
    try {
      await api.post(`/check/jobs/${jobId}/cancel`);
      // Update immediately
      const { data } = await api.get<JobSummaryResponse>("/check/jobs/summary");
      setJobSummary(data);
    } catch (e) {
      // Ignored
    }
  };

  const pctColor = (pct: number) => {
    if (pct >= 50) return "text-red-500";
    if (pct >= 25) return "text-amber-500";
    if (pct > 0) return "text-blue-500";
    return "text-emerald-500";
  };

  const pctBg = (pct: number) => {
    if (pct >= 50) return "bg-red-50 dark:bg-red-900/20";
    if (pct >= 25) return "bg-amber-50 dark:bg-amber-900/20";
    if (pct > 0) return "bg-blue-50 dark:bg-blue-900/20";
    return "bg-emerald-50 dark:bg-emerald-900/20";
  };

  const cards = [
    {
      title: "Check for Plagiarism",
      description: "Upload a PDF and compare it against the reference corpus",
      icon: FileSearch,
      to: "/check",
      color: "from-blue-500 to-indigo-600",
      bgColor: "bg-blue-50 dark:bg-blue-900/20",
      iconColor: "text-blue-600 dark:text-blue-400",
      size: "large",
    },
    {
      title: "My References",
      description: "Manage your private reference dataset",
      icon: FolderOpen,
      to: "/my-references",
      color: "from-emerald-500 to-teal-600",
      bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      size: "normal",
    },
    {
      title: "Check History",
      description: "Review past plagiarism reports",
      icon: History,
      to: "/history",
      color: "from-amber-500 to-orange-600",
      bgColor: "bg-amber-50 dark:bg-amber-900/20",
      iconColor: "text-amber-600 dark:text-amber-400",
      size: "normal",
    },
    ...(isAdmin ? [{
      title: "Admin Panel",
      description: "Manage global corpus and users",
      icon: Settings,
      to: "/admin",
      color: "from-purple-500 to-violet-600",
      bgColor: "bg-purple-50 dark:bg-purple-900/20",
      iconColor: "text-purple-600 dark:text-purple-400",
      size: "normal" as const,
    }] : []),
  ];

  // Calculate stats
  const totalChecks = allChecks.length;
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const thisMonthChecks = allChecks.filter(c => {
    const d = new Date(c.created_at);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  }).length;
  const cleanDocs = allChecks.filter(c => c.overall_plagiarism_percent === 0).length;
  const flaggedDocs = allChecks.filter(c => c.overall_plagiarism_percent > 0).length;
  const avgScore = totalChecks > 0 
    ? Math.round(allChecks.reduce((a, b) => a + b.overall_plagiarism_percent, 0) / totalChecks) 
    : 0;

  const recentChecks = allChecks.slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Compact Welcome Header */}
        <motion.div variants={itemVariants} className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <motion.div 
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-xs font-medium text-blue-700 dark:text-blue-300"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
              >
                <Sparkles className="w-3 h-3" />
                {isAdmin ? "Admin" : "Student"}
              </motion.div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-zinc-100">
              Welcome back, {fullName?.split(" ")[0]}
            </h1>
            <p className="text-slate-500 dark:text-zinc-400 text-sm mt-0.5">
              Ready to ensure your academic work meets integrity standards?
            </p>
          </div>
        </motion.div>

        <UploadQueuePanel />

        {/* Quick Actions - Bento Grid (Prominent) */}
        <motion.div variants={itemVariants}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card, index) => {
              const Icon = card.icon;
              const isLarge = card.size === "large";
              return (
                <motion.div
                  key={card.to}
                  className={`${isLarge ? "sm:col-span-2 lg:row-span-2" : ""}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + index * 0.08 }}
                >
                  <Link to={card.to}>
                    <motion.div
                      className={`group relative h-full glass rounded-2xl overflow-hidden ${isLarge ? "min-h-[180px] lg:min-h-[260px] p-6" : "p-5"}`}
                      whileHover={{ y: -4, transition: { duration: 0.2 } }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {/* Animated Background Gradient */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
                      <div className={`absolute -bottom-10 -right-10 w-32 h-32 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-20 blur-2xl transition-opacity duration-500`} />
                      
                      {/* Icon */}
                      <div className={`${isLarge ? "w-14 h-14" : "w-11 h-11"} rounded-xl ${card.bgColor} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform duration-300`}>
                        <Icon className={`${isLarge ? "w-7 h-7" : "w-5 h-5"} ${card.iconColor}`} />
                      </div>

                      {/* Content */}
                      <h3 className={`font-bold text-slate-800 dark:text-zinc-100 mb-1.5 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors ${isLarge ? "text-xl" : "text-base"}`}>
                        {card.title}
                      </h3>
                      <p className={`text-slate-500 dark:text-zinc-400 leading-relaxed ${isLarge ? "text-sm" : "text-xs"}`}>
                        {card.description}
                      </p>

                      {/* Arrow */}
                      <div className={`absolute rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-2 group-hover:translate-x-0 ${isLarge ? "bottom-6 right-6 w-11 h-11" : "bottom-4 right-4 w-9 h-9"}`}>
                        <ArrowUpRight className={`text-slate-600 dark:text-zinc-400 ${isLarge ? "w-5 h-5" : "w-4 h-4"}`} />
                      </div>
                    </motion.div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Current Checks Widget */}
        <AnimatePresence>
          {jobSummary && (jobSummary.running_job || jobSummary.queued_count > 0) && (
            <motion.div
              variants={itemVariants}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              className="glass rounded-2xl p-5 overflow-hidden"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100 flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                  Current Checks
                </h2>
                <Link to="/check" className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">
                  View full queue →
                </Link>
              </div>

              {jobSummary.running_job && (
                <div className="mb-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <motion.div
                        className="w-5 h-5 border-2 border-blue-300 border-t-blue-600 rounded-full"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      />
                      <p
                        className="font-semibold text-slate-800 dark:text-zinc-100 truncate"
                        title={getCheckProgressDocumentLabel(jobSummary.running_job) || "Check in progress"}
                      >
                        {getCheckProgressDocumentLabel(jobSummary.running_job) || "Check in progress"}
                      </p>
                    </div>
                    {jobSummary.running_job.started_at && (() => {
                      const elapsed = Math.floor((Date.now() - new Date(jobSummary.running_job.started_at).getTime()) / 1000);
                      const min = Math.floor(elapsed / 60);
                      const sec = elapsed % 60;
                      return <span className="text-xs text-slate-500 dark:text-zinc-400">{min}:{sec.toString().padStart(2, "0")} elapsed</span>;
                    })()}
                  </div>
                  
                  <div className="h-1.5 bg-blue-200 dark:bg-blue-900/50 rounded-full overflow-hidden mb-2">
                    <motion.div
                      className="h-full bg-blue-600"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.round((jobSummary.running_job.progress_current / Math.max(jobSummary.running_job.progress_total, 1)) * 100)}%` }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                  <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                    {jobSummary.running_job.message || "Analyzing documents..."}
                  </p>

                  {jobSummary.running_job.status === "completed" && jobSummary.running_job.result_json && (
                    <div className="mt-3 flex justify-end">
                      <Link
                        to={`/history/${JSON.parse(jobSummary.running_job.result_json).report_id}`}
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition"
                      >
                        View Report
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {jobSummary.queued_count > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-slate-600 dark:text-zinc-400 mb-2">
                    Queued ({jobSummary.queued_count})
                  </h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {jobSummary.queued_jobs.map((qJob) => (
                      <div key={qJob.id} className="flex items-center justify-between text-sm p-2 rounded-lg bg-slate-50 dark:bg-zinc-800/50 border border-slate-100 dark:border-white/5">
                        <div className="flex items-center gap-3">
                          <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-zinc-700 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-zinc-400">
                            {qJob.queue_position}
                          </span>
                          <span className="text-slate-700 dark:text-zinc-300 font-medium">
                            {qJob.filename || "Unknown file"}
                          </span>
                        </div>
                        <button
                          onClick={() => handleCancelJob(qJob.id)}
                          className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Compact Stats Bar */}
        <motion.div variants={itemVariants}>
          {loading ? <SkeletonStatBar /> : (
          <div className="glass rounded-xl px-3 sm:px-4 py-3">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {/* Total Checks */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-bold text-slate-800 dark:text-zinc-100 leading-none">{totalChecks}</p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400">Total</p>
              </div>
            </div>
            
            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-white/10" />
            
            {/* This Month */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-purple-50 dark:bg-purple-900/20 flex items-center justify-center flex-shrink-0">
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-bold text-slate-800 dark:text-zinc-100 leading-none">{thisMonthChecks}</p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400">This Month</p>
              </div>
            </div>
            
            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-white/10" />
            
            {/* Avg Score */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center flex-shrink-0">
                <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-bold text-slate-800 dark:text-zinc-100 leading-none">{avgScore}%</p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400">Avg Score</p>
              </div>
            </div>
            
            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-white/10" />
            
            {/* Clean Docs */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-bold text-slate-800 dark:text-zinc-100 leading-none">{cleanDocs}</p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400">Clean</p>
              </div>
            </div>
            
            <div className="hidden sm:block w-px h-8 bg-slate-200 dark:bg-white/10" />
            
            {/* Flagged Docs */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-50 dark:bg-rose-900/20 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <p className="text-base sm:text-lg font-bold text-slate-800 dark:text-zinc-100 leading-none">{flaggedDocs}</p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-zinc-400">Flagged</p>
              </div>
            </div>
          </div>
          </div>
          )}
        </motion.div>

        {/* Recent Checks */}
        {loading && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-3">
              <div className="skeleton h-5 w-32 rounded" />
            </div>
            <div className="glass rounded-2xl overflow-hidden divide-y divide-slate-200 dark:divide-white/10">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonHistoryRow key={i} delay={i * 0.06} />
              ))}
            </div>
          </motion.div>
        )}
        {!loading && recentChecks.length > 0 && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100">Recent Checks</h2>
              <Link 
                to="/history" 
                className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors flex items-center gap-1"
              >
                View all
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="glass rounded-2xl overflow-hidden">
              <div className="divide-y divide-slate-200 dark:divide-white/10">
                {recentChecks.map((item, index) => (
                  <motion.div
                    key={item.id}
                    className="p-3 sm:p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + index * 0.05 }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-lg ${pctBg(item.overall_plagiarism_percent)} flex items-center justify-center flex-shrink-0`}>
                        <FileText className={`w-4 h-4 ${pctColor(item.overall_plagiarism_percent)}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 dark:text-zinc-100 text-sm truncate">
                          {item.document_name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-zinc-400">
                          {new Date(item.created_at).toLocaleDateString("en-US", { 
                            month: "short", 
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className={`text-base font-bold ${pctColor(item.overall_plagiarism_percent)}`}>
                          {item.overall_plagiarism_percent}%
                        </span>
                        <p className="text-xs text-slate-400 dark:text-zinc-500">
                          {item.total_flagged} flagged
                        </p>
                      </div>
                      <Link
                        to="/history"
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
                      >
                        <ArrowUpRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Empty State */}
        {recentChecks.length === 0 && !loading && (
          <motion.div 
            variants={itemVariants}
            className="glass rounded-2xl p-10 text-center"
          >
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-7 h-7 text-slate-400 dark:text-zinc-500" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 dark:text-zinc-100 mb-1.5">
              No checks yet
            </h3>
            <p className="text-slate-500 dark:text-zinc-400 text-sm mb-5 max-w-md mx-auto">
              Start by uploading a document to check for plagiarism against our reference corpus.
            </p>
            <Link
              to="/check"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors"
            >
              <FileSearch className="w-4 h-4" />
              Start Your First Check
            </Link>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
