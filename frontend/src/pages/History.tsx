import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Clock,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Search,
  X,
  Eye,
  Layers,
  Type,
  LoaderCircle,
} from "lucide-react";
import api from "../api/client";
import type { CheckHistoryItem, CheckHistoryDetail } from "../types";
import { SkeletonHistoryCard, SkeletonStatCard } from "../components/ui/SkeletonCard";
import { normalizeReportPayload } from "../utils/reportNormalizer";

// Code-split ReportViewer so the initial /history route is fast.
// ReportViewer + react-pdf + pdf-lib collectively pull in a heavy chunk that
// only matters once a user opens a report.
const ReportViewer = lazy(() => import("../components/report/ReportViewer"));

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
    },
  },
};

type HistoryMode = "single" | "bulk" | "text";

interface BulkHistoryRun {
  id: string;
  items: CheckHistoryItem[];
  latestCreatedAt: string;
  fileCount: number;
  averagePlagiarism: number;
  totalFlagged: number;
}

export default function History() {
  const [items, setItems] = useState<CheckHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeReport, setActiveReport] = useState<CheckHistoryDetail | null>(null);
  const [activeReportPdfUrl, setActiveReportPdfUrl] = useState<string | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [historyMode, setHistoryMode] = useState<HistoryMode>("single");
  const [expandedBulkRunId, setExpandedBulkRunId] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<CheckHistoryItem[]>("/check/history")
      .then(({ data }) => setItems(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const viewReport = async (id: number) => {
    setLoadingReport(true);
    try {
      if (activeReportPdfUrl) {
        URL.revokeObjectURL(activeReportPdfUrl);
        setActiveReportPdfUrl(null);
      }

      const { data } = await api.get<CheckHistoryDetail>(`/check/history/${id}`);
      setActiveReport(data);

      if (data.checked_pdf_filename) {
        try {
          const pdfResponse = await api.get(`/check/history/${id}/pdf`, {
            responseType: "blob",
          });
          setActiveReportPdfUrl(URL.createObjectURL(pdfResponse.data));
        } catch {
          setActiveReportPdfUrl(null);
        }
      }
    } catch {
      // Error handled silently
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    return () => {
      if (activeReportPdfUrl) {
        URL.revokeObjectURL(activeReportPdfUrl);
      }
    };
  }, [activeReportPdfUrl]);

  const closeReport = () => {
    if (activeReportPdfUrl) {
      URL.revokeObjectURL(activeReportPdfUrl);
      setActiveReportPdfUrl(null);
    }
    setActiveReport(null);
  };

  // Parse + normalize once per active report instead of on every render of the
  // History page. For reports with thousands of matches, re-parsing huge JSON
  // on every parent re-render was a major source of UI lag.
  const normalizedActiveReport = useMemo(() => {
    if (!activeReport) return null;
    try {
      return normalizeReportPayload(JSON.parse(activeReport.report_json));
    } catch {
      return null;
    }
  }, [activeReport]);

  const getStatusConfig = (pct: number) => {
    if (pct >= 50) {
      return {
        icon: AlertTriangle,
        color: "text-red-500",
        bgColor: "bg-red-50 dark:bg-red-900/20",
        label: "High",
      };
    }
    if (pct >= 25) {
      return {
        icon: AlertCircle,
        color: "text-amber-500",
        bgColor: "bg-amber-50 dark:bg-amber-900/20",
        label: "Moderate",
      };
    }
    if (pct > 0) {
      return {
        icon: AlertCircle,
        color: "text-blue-500",
        bgColor: "bg-blue-50 dark:bg-blue-900/20",
        label: "Low",
      };
    }
    return {
      icon: CheckCircle2,
      color: "text-emerald-500",
      bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
      label: "Clean",
    };
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return "Today, " + date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    }
    if (diffDays === 1) {
      return "Yesterday, " + date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    }
    if (diffDays < 7) {
      return date.toLocaleDateString("en-US", { weekday: "long", hour: "2-digit", minute: "2-digit" });
    }
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const singleItems = items.filter((item) => item.check_mode === "single");
  const textItems = items.filter((item) => item.check_mode === "text");

  const bulkRunMap = new Map<string, CheckHistoryItem[]>();
  for (const item of items) {
    if (item.check_mode !== "bulk" || !item.bulk_run_id) {
      continue;
    }
    const existing = bulkRunMap.get(item.bulk_run_id) ?? [];
    existing.push(item);
    bulkRunMap.set(item.bulk_run_id, existing);
  }

  const bulkRuns: BulkHistoryRun[] = Array.from(bulkRunMap.entries())
    .map(([id, runItems]) => {
      const latestCreatedAt = runItems.reduce(
        (latest, current) => (new Date(current.created_at) > new Date(latest) ? current.created_at : latest),
        runItems[0].created_at
      );

      return {
        id,
        items: runItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
        latestCreatedAt,
        fileCount: runItems.length,
        averagePlagiarism: Math.round(
          runItems.reduce((sum, current) => sum + current.overall_plagiarism_percent, 0) / runItems.length
        ),
        totalFlagged: runItems.reduce((sum, current) => sum + current.total_flagged, 0),
      };
    })
    .sort((a, b) => new Date(b.latestCreatedAt).getTime() - new Date(a.latestCreatedAt).getTime());

  const query = searchQuery.trim().toLowerCase();
  const filteredSingleItems = singleItems.filter((item) => item.document_name.toLowerCase().includes(query));
  const filteredBulkRuns = bulkRuns.filter((run) =>
    run.items.some((item) => item.document_name.toLowerCase().includes(query))
  );
  const filteredTextItems = textItems.filter((item) => item.document_name.toLowerCase().includes(query));

  const getModeStats = () => {
    if (historyMode === "bulk") {
      const avgPlagiarism = filteredBulkRuns.length > 0
        ? Math.round(filteredBulkRuns.reduce((sum, run) => sum + run.averagePlagiarism, 0) / filteredBulkRuns.length)
        : 0;

      return [
        { label: "Bulk Runs", value: filteredBulkRuns.length },
        { label: "Files In Runs", value: filteredBulkRuns.reduce((sum, run) => sum + run.fileCount, 0) },
        { label: "Flagged Files", value: filteredBulkRuns.reduce((sum, run) => sum + run.items.filter((item) => item.total_flagged > 0).length, 0) },
        { label: "Avg. Plagiarism", value: `${avgPlagiarism}%` },
      ];
    }

    if (historyMode === "text") {
      const now = new Date();
      const curMonth = now.getMonth();
      const curYear = now.getFullYear();
      return [
        { label: "Text Checks", value: filteredTextItems.length },
        { label: "This Month", value: filteredTextItems.filter((item) => { const d = new Date(item.created_at); return d.getMonth() === curMonth && d.getFullYear() === curYear; }).length },
        { label: "Flagged", value: filteredTextItems.filter((item) => item.total_flagged > 0).length },
        { label: "Clean", value: filteredTextItems.filter((item) => item.total_flagged === 0).length },
      ];
    }

    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    return [
      { label: "Single Checks", value: filteredSingleItems.length },
      { label: "This Month", value: filteredSingleItems.filter((item) => { const d = new Date(item.created_at); return d.getMonth() === curMonth && d.getFullYear() === curYear; }).length },
      { label: "Flagged", value: filteredSingleItems.filter((item) => item.total_flagged > 0).length },
      { label: "Clean", value: filteredSingleItems.filter((item) => item.total_flagged === 0).length },
    ];
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-zinc-100">
              Check History
            </h1>
            <p className="text-slate-500 dark:text-zinc-400 mt-1">
              Single PDF checks, pasted text checks, or grouped bulk runs
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-zinc-800 p-1 gap-1">
              {([
                { key: "single" as const, label: "Single Checks", icon: FileText },
                { key: "bulk" as const, label: "Bulk Checks", icon: Layers },
                { key: "text" as const, label: "Text Checks", icon: Type },
              ]).map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setHistoryMode(key)}
                  className={`flex-1 px-4 py-2 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 ${
                    historyMode === key
                      ? "bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-300"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                placeholder={
                  historyMode === "bulk"
                    ? "Search files in bulk runs..."
                    : historyMode === "text"
                      ? "Search text checks..."
                      : "Search documents..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900/50 text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all w-full sm:w-64"
              />
            </div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <SkeletonStatCard key={i} delay={i * 0.05} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {getModeStats().map((stat, index) => (
                <motion.div
                  key={stat.label}
                  className="glass rounded-2xl p-4"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + index * 0.05 }}
                  whileHover={{ y: -2 }}
                >
                  <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100">{stat.value}</p>
                  <p className="text-sm text-slate-500 dark:text-zinc-400">{stat.label}</p>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

        <motion.div variants={itemVariants} className="glass rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonHistoryCard key={i} delay={i * 0.06} />
              ))}
            </div>
          ) : historyMode === "single" && filteredSingleItems.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8 text-slate-400 dark:text-zinc-500" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-2">
                {searchQuery ? "No matches found" : "No single checks yet"}
              </h3>
              <p className="text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                {searchQuery
                  ? "Try adjusting your search terms."
                  : "Run a single plagiarism check and it will appear here."}
              </p>
            </div>
          ) : historyMode === "bulk" && filteredBulkRuns.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                <Layers className="w-8 h-8 text-slate-400 dark:text-zinc-500" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-2">
                {searchQuery ? "No bulk runs found" : "No bulk runs yet"}
              </h3>
              <p className="text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                {searchQuery
                  ? "Try searching for a different filename from one of your bulk runs."
                  : "Run a bulk plagiarism check and it will appear here as a grouped run."}
              </p>
            </div>
          ) : historyMode === "text" && filteredTextItems.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                <Type className="w-8 h-8 text-slate-400 dark:text-zinc-500" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-2">
                {searchQuery ? "No matches found" : "No text checks yet"}
              </h3>
              <p className="text-slate-500 dark:text-zinc-400 max-w-md mx-auto">
                {searchQuery
                  ? "Try adjusting your search terms."
                  : "Run a text plagiarism check on the Check page and it will appear here only in this tab."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {historyMode === "single" && filteredSingleItems.map((item, index) => {
                const status = getStatusConfig(item.overall_plagiarism_percent);
                const StatusIcon = status.icon;

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="p-4 sm:p-6 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className={`w-12 h-12 rounded-xl ${status.bgColor} flex items-center justify-center flex-shrink-0`}>
                          <StatusIcon className={`w-6 h-6 ${status.color}`} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                            {item.document_name}
                          </h3>
                          <div className="flex items-center gap-3 mt-1 text-sm text-slate-500 dark:text-zinc-400">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {formatDate(item.created_at)}
                            </span>
                            <span>·</span>
                            <span>{item.total_pages} pages</span>
                            <span>·</span>
                            <span>{item.total_flagged} flagged</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="text-right">
                          <span className={`text-2xl font-bold ${status.color}`}>
                            {item.overall_plagiarism_percent}%
                          </span>
                          <p className="text-xs text-slate-400 dark:text-zinc-500">{status.label}</p>
                        </div>
                        <motion.button
                          onClick={() => viewReport(item.id)}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-medium text-sm transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <Eye className="w-4 h-4" />
                          View
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {historyMode === "text" && filteredTextItems.map((item, index) => {
                const status = getStatusConfig(item.overall_plagiarism_percent);
                const StatusIcon = status.icon;

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="p-4 sm:p-6 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors group"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        <div className={`w-12 h-12 rounded-xl ${status.bgColor} flex items-center justify-center flex-shrink-0`}>
                          <StatusIcon className={`w-6 h-6 ${status.color}`} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                            {item.document_name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-slate-500 dark:text-zinc-400">
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {formatDate(item.created_at)}
                            </span>
                            <span>·</span>
                            <span>{item.total_sentences} sentences</span>
                            <span>·</span>
                            <span>{item.total_flagged} flagged</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <div className="text-right">
                          <span className={`text-2xl font-bold ${status.color}`}>
                            {item.overall_plagiarism_percent}%
                          </span>
                          <p className="text-xs text-slate-400 dark:text-zinc-500">{status.label}</p>
                        </div>
                        <motion.button
                          onClick={() => viewReport(item.id)}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-medium text-sm transition-colors"
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          <Eye className="w-4 h-4" />
                          View
                          <ChevronRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}

              {historyMode === "bulk" && filteredBulkRuns.map((run, index) => {
                const status = getStatusConfig(run.averagePlagiarism);
                const StatusIcon = status.icon;
                const isExpanded = expandedBulkRunId === run.id;
                const newestItem = run.items[0];

                return (
                  <motion.div
                    key={run.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="p-4 sm:p-6 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <div className={`w-12 h-12 rounded-xl ${status.bgColor} flex items-center justify-center flex-shrink-0`}>
                            <StatusIcon className={`w-6 h-6 ${status.color}`} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                              Bulk Run with {run.fileCount} file{run.fileCount !== 1 ? "s" : ""}
                            </h3>
                            <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-slate-500 dark:text-zinc-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                {formatDate(run.latestCreatedAt)}
                              </span>
                              <span>·</span>
                              <span>{run.totalFlagged} total flagged</span>
                              <span>·</span>
                              <span>Newest: {newestItem.document_name}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4">
                          <div className="text-right">
                            <span className={`text-2xl font-bold ${status.color}`}>
                              {run.averagePlagiarism}%
                            </span>
                            <p className="text-xs text-slate-400 dark:text-zinc-500">Avg. plagiarism</p>
                          </div>
                          <motion.button
                            onClick={() => setExpandedBulkRunId(isExpanded ? null : run.id)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-medium text-sm transition-colors"
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            {isExpanded ? "Hide Files" : "View Run"}
                            <ChevronRight className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                          </motion.button>
                        </div>
                      </div>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-zinc-900/40">
                              <div className="space-y-2">
                                {run.items.map((item) => {
                                  const itemStatus = getStatusConfig(item.overall_plagiarism_percent);
                                  return (
                                    <div
                                      key={item.id}
                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-zinc-800/70"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate font-medium text-slate-800 dark:text-zinc-100">
                                          {item.document_name}
                                        </p>
                                        <p className="text-sm text-slate-500 dark:text-zinc-400">
                                          {formatDate(item.created_at)} · {item.total_pages} pages · {item.total_flagged} flagged
                                        </p>
                                      </div>

                                      <div className="flex items-center gap-3 sm:justify-end">
                                        <div className="text-right">
                                          <span className={`text-lg font-bold ${itemStatus.color}`}>
                                            {item.overall_plagiarism_percent}%
                                          </span>
                                        </div>
                                        <motion.button
                                          onClick={() => viewReport(item.id)}
                                          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-medium text-sm transition-colors"
                                          whileHover={{ scale: 1.02 }}
                                          whileTap={{ scale: 0.98 }}
                                        >
                                          <Eye className="w-4 h-4" />
                                          View Report
                                        </motion.button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        <AnimatePresence>
          {activeReport && (
            <>
              <motion.div
                className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={closeReport}
              />
              <motion.div
                className="fixed inset-x-0 bottom-0 top-[8vh] sm:inset-8 lg:inset-12 z-50 overflow-hidden"
                initial={{ opacity: 0, scale: 0.98, y: 24 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: 24 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                <div className="h-full glass-strong rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col">
                  <div className="flex items-center justify-between p-4 sm:p-6 border-b border-slate-200 dark:border-white/10">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800 dark:text-zinc-100">
                        Report Details
                      </h2>
                      <p className="text-sm text-slate-500">{activeReport.document_name}</p>
                    </div>
                    <button
                      onClick={closeReport}
                      className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-zinc-800/50 transition-colors"
                    >
                      <X className="w-5 h-5 text-slate-500" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-auto p-4 sm:p-6">
                    {normalizedActiveReport ? (
                      <Suspense
                        fallback={
                          <div className="flex items-center justify-center py-20 text-slate-500 dark:text-zinc-400">
                            <LoaderCircle className="w-5 h-5 animate-spin-slow mr-2" />
                            Loading report viewer...
                          </div>
                        }
                      >
                        <ReportViewer report={normalizedActiveReport} pdfUrl={activeReportPdfUrl} />
                      </Suspense>
                    ) : (
                      <div className="py-20 text-center text-slate-500 dark:text-zinc-400">
                        Unable to load this report.
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {loadingReport && (
            <motion.div
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-50 flex items-center justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                className="glass-strong rounded-2xl p-8 flex flex-col items-center gap-4"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
              >
                <motion.div
                  className="w-12 h-12 border-4 border-blue-200 dark:border-blue-800 border-t-blue-600 dark:border-t-blue-400 rounded-full"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                />
                <p className="text-slate-600 dark:text-zinc-400 font-medium">Loading report...</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
