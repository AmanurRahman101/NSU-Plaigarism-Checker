import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { FileSearch, AlertCircle, CheckCircle2, Sparkles, ArrowRight, FileText, Shield, Layers, X, Trash2, Type } from "lucide-react";
import api from "../api/client";
import type { PlagiarismReport, RefFile } from "../types";
import UploadZone from "../components/upload/UploadZone";
import DatasetToggles from "../components/upload/DatasetToggles";
import ReportViewer from "../components/report/ReportViewer";
import { normalizeReportPayload } from "../utils/reportNormalizer";

const PROGRESS_STEPS = [
  { icon: FileText, label: "Uploading document..." },
  { icon: FileSearch, label: "Extracting text from PDF..." },
  { icon: Sparkles, label: "Analyzing pages and sentences..." },
  { icon: Shield, label: "Querying vector database..." },
  { icon: Sparkles, label: "Generating AI explanations..." },
  { icon: CheckCircle2, label: "Compiling final report..." },
];

function AIProgressTimeline({
  steps,
  currentStep,
}: {
  steps: typeof PROGRESS_STEPS;
  currentStep: number;
}) {
  return (
    <div className="relative py-2">
      {/* Animated vertical rail */}
      <motion.div
        className="absolute left-[19px] top-7 bottom-7 w-px bg-gradient-to-b from-blue-500 via-blue-400 to-transparent origin-top"
        initial={{ scaleY: 0 }}
        animate={{ scaleY: currentStep > 0 ? currentStep / (steps.length - 1) : 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      />

      <div className="space-y-1">
        {steps.map((step, i) => {
          const Icon = step.icon;
          const done = i < currentStep;
          const active = i === currentStep;

          return (
            <motion.div
              key={i}
              className="relative flex items-center gap-4 py-2"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: i <= currentStep ? 1 : 0.3, x: 0 }}
              transition={{ delay: i * 0.08, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            >
              <motion.div
                className={`relative z-10 w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border-2 transition-colors ${
                  done
                    ? "bg-blue-500 border-blue-500 shadow-[0_0_14px_rgba(59,130,246,0.45)]"
                    : active
                    ? "bg-blue-50 dark:bg-blue-900/40 border-blue-400 dark:border-blue-500"
                    : "bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-white/10"
                }`}
                animate={active ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                transition={{ duration: 1.4, repeat: active ? Infinity : 0, ease: "easeInOut" }}
              >
                {done ? (
                  <CheckCircle2 className="w-5 h-5 text-white" />
                ) : (
                  <Icon className={`w-5 h-5 ${active ? "text-blue-500 dark:text-blue-400" : "text-slate-400 dark:text-zinc-500"}`} />
                )}
              </motion.div>

              <div className="flex-1">
                <p
                  className={`text-sm font-medium leading-tight transition-colors duration-300 ${
                    done
                      ? "text-slate-600 dark:text-zinc-400"
                      : active
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-slate-400 dark:text-zinc-500"
                  }`}
                >
                  {step.label}
                </p>
                {done && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-xs text-emerald-500 mt-0.5"
                  >
                    ✓ Done
                  </motion.p>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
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
      duration: 0.5,
    },
  },
};

interface BulkResult {
  fileName: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  report?: PlagiarismReport;
  pdfUrl?: string;
  error?: string;
}

type CheckMode = "single" | "bulk" | "text";

const MAX_BULK_FILES = 50;
const MIN_BULK_FILES = 2;
const MAX_TEXT_LENGTH = 50000;

export default function CheckPage() {
  const [file, setFile] = useState<File | null>(null);
  const [checkAdmin, setCheckAdmin] = useState(true);
  const [checkPrivate, setCheckPrivate] = useState(true);
  const [report, setReport] = useState<PlagiarismReport | null>(null);
  const [reportPdfUrl, setReportPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [progressStep, setProgressStep] = useState(0);
  const progressRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  // ── Mode state ────────────────────────────────────────────────
  const [mode, setMode] = useState<CheckMode>("single");

  // ── Text mode state ───────────────────────────────────────────
  const [textInput, setTextInput] = useState("");

  // ── Bulk mode state ───────────────────────────────────────────
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [bulkResults, setBulkResults] = useState<BulkResult[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkCurrentIndex, setBulkCurrentIndex] = useState(-1);
  const [selectedBulkResult, setSelectedBulkResult] = useState<number | null>(null);
  const bulkAbortRef = useRef(false);
  const bulkRequestControllerRef = useRef<AbortController | null>(null);

  // ── Per-file selection state ──────────────────────────────────
  const [adminFiles, setAdminFiles] = useState<RefFile[]>([]);
  const [privateFiles, setPrivateFiles] = useState<RefFile[]>([]);
  const [adminFilesLoading, setAdminFilesLoading] = useState(false);
  const [privateFilesLoading, setPrivateFilesLoading] = useState(false);
  const [selectedAdminFiles, setSelectedAdminFiles] = useState<string[]>([]);
  const [selectedPrivateFiles, setSelectedPrivateFiles] = useState<string[]>([]);

  // Fetch file lists on mount
  const fetchAdminFiles = useCallback(async () => {
    setAdminFilesLoading(true);
    try {
      const { data } = await api.get<RefFile[]>("/references/global");
      setAdminFiles(data);
      setSelectedAdminFiles(data.map((f) => f.filename));
    } catch {
      /* ignore – empty list is fine */
    } finally {
      setAdminFilesLoading(false);
    }
  }, []);

  const fetchPrivateFiles = useCallback(async () => {
    setPrivateFilesLoading(true);
    try {
      const { data } = await api.get<RefFile[]>("/references/mine");
      setPrivateFiles(data);
      setSelectedPrivateFiles(data.map((f) => f.filename));
    } catch {
      /* ignore */
    } finally {
      setPrivateFilesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminFiles();
    fetchPrivateFiles();
  }, [fetchAdminFiles, fetchPrivateFiles]);

  // Cycle through progress steps while loading (single or bulk)
  const isProcessing = loading || bulkProcessing;
  useEffect(() => {
    if (!isProcessing) {
      setProgressStep(0);
      return;
    }
    const interval = setInterval(() => {
      setProgressStep((prev) =>
        prev < PROGRESS_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 4000);
    return () => clearInterval(interval);
  }, [isProcessing, bulkCurrentIndex]);

  useEffect(() => {
    return () => {
      if (reportPdfUrl) {
        URL.revokeObjectURL(reportPdfUrl);
      }
    };
  }, [reportPdfUrl]);

  // ── Helpers for form data building ────────────────────────────
  const buildFilterParams = () => {
    const adminFilesToSend =
      checkAdmin && selectedAdminFiles.length > 0 && selectedAdminFiles.length < adminFiles.length
        ? selectedAdminFiles
        : [];
    const privateFilesToSend =
      checkPrivate && selectedPrivateFiles.length > 0 && selectedPrivateFiles.length < privateFiles.length
        ? selectedPrivateFiles
        : [];
    const effectiveAdmin = checkAdmin && selectedAdminFiles.length > 0;
    const effectivePrivate = checkPrivate && selectedPrivateFiles.length > 0;
    return { adminFilesToSend, privateFilesToSend, effectiveAdmin, effectivePrivate };
  };

  const handleCheck = async () => {
    if (!file) return;
    setError("");
    setLoading(true);
    setReport(null);
    if (reportPdfUrl) {
      URL.revokeObjectURL(reportPdfUrl);
      setReportPdfUrl(null);
    }

    const { adminFilesToSend, privateFilesToSend, effectiveAdmin, effectivePrivate } = buildFilterParams();

    if (!effectiveAdmin && !effectivePrivate) {
      setError("Select at least one file from a dataset to check against.");
      setLoading(false);
      return;
    }

    setTimeout(() => {
      progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);

    const form = new FormData();
    form.append("file", file);
    form.append("check_admin", String(effectiveAdmin));
    form.append("check_private", String(effectivePrivate));
    form.append("admin_files", JSON.stringify(adminFilesToSend));
    form.append("private_files", JSON.stringify(privateFilesToSend));
    form.append("check_mode", "single");

    try {
      const { data } = await api.post<PlagiarismReport>("/check/", form);
      setReport(normalizeReportPayload(data));
      setReportPdfUrl(URL.createObjectURL(file));
      toast.success(`Check complete — ${data.overall_plagiarism_percent}% plagiarism detected.`);
      setTimeout(() => {
        reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    } catch (err: unknown) {
      interface AxiosErr {
        response?: { data?: { detail?: string } };
      }
      const ae = err as AxiosErr;
      const msg = ae.response?.data?.detail || "Check failed. Is Ollama running?";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // ── Text mode handler ──────────────────────────────────────────
  const handleTextCheck = async () => {
    const trimmed = textInput.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_TEXT_LENGTH) {
      setError(`Text exceeds the ${MAX_TEXT_LENGTH.toLocaleString()} character limit.`);
      return;
    }

    setError("");
    setLoading(true);
    setReport(null);
    if (reportPdfUrl) {
      URL.revokeObjectURL(reportPdfUrl);
      setReportPdfUrl(null);
    }

    const { adminFilesToSend, privateFilesToSend, effectiveAdmin, effectivePrivate } = buildFilterParams();

    if (!effectiveAdmin && !effectivePrivate) {
      setError("Select at least one file from a dataset to check against.");
      setLoading(false);
      return;
    }

    setTimeout(() => {
      progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);

    const form = new FormData();
    form.append("text", trimmed);
    form.append("check_admin", String(effectiveAdmin));
    form.append("check_private", String(effectivePrivate));
    form.append("admin_files", JSON.stringify(adminFilesToSend));
    form.append("private_files", JSON.stringify(privateFilesToSend));
    form.append("check_mode", "text");

    try {
      const { data } = await api.post<PlagiarismReport>("/check/text", form);
      setReport(normalizeReportPayload(data));
      toast.success(`Check complete — ${data.overall_plagiarism_percent}% plagiarism detected.`);
      setTimeout(() => {
        reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 300);
    } catch (err: unknown) {
      interface AxiosErr {
        response?: { data?: { detail?: string } };
      }
      const ae = err as AxiosErr;
      const msg = ae.response?.data?.detail || "Text check failed. The server may not support this feature yet.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // ── Bulk mode handlers ────────────────────────────────────────
  const handleBulkFile = useCallback((f: File) => {
    setBulkFiles((prev) => {
      if (prev.length >= MAX_BULK_FILES) {
        toast.error(`Maximum ${MAX_BULK_FILES} files allowed`);
        return prev;
      }
      if (prev.some((p) => p.name === f.name && p.size === f.size)) {
        return prev; // skip duplicate
      }
      return [...prev, f];
    });
  }, []);

  const removeBulkFile = (index: number) => {
    setBulkFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const clearBulkFiles = () => {
    setBulkFiles([]);
    setBulkResults([]);
    setSelectedBulkResult(null);
  };

  const isAbortError = (err: unknown) => {
    if (!(err instanceof Error)) {
      return false;
    }

    return err.name === "AbortError" || "code" in err && err.code === "ERR_CANCELED";
  };

  const handleBulkCheck = async () => {
    if (bulkFiles.length < MIN_BULK_FILES) {
      setError(`Select at least ${MIN_BULK_FILES} PDFs for bulk check.`);
      return;
    }
    const { adminFilesToSend, privateFilesToSend, effectiveAdmin, effectivePrivate } = buildFilterParams();
    if (!effectiveAdmin && !effectivePrivate) {
      setError("Select at least one file from a dataset to check against.");
      return;
    }

    setError("");
    setBulkProcessing(true);
    setSelectedBulkResult(null);
    setReport(null);
    bulkAbortRef.current = false;
    const bulkRunId = crypto.randomUUID();
    let completedCount = 0;

    const initial: BulkResult[] = bulkFiles.map((f) => ({
      fileName: f.name,
      status: "pending",
    }));
    setBulkResults(initial);

    setTimeout(() => {
      progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);

    for (let i = 0; i < bulkFiles.length; i++) {
      if (bulkAbortRef.current) break;
      setBulkCurrentIndex(i);
      setProgressStep(0);

      setBulkResults((prev) =>
        prev.map((r, idx) => (idx === i ? { ...r, status: "processing" } : r))
      );

      const form = new FormData();
      form.append("file", bulkFiles[i]);
      form.append("check_admin", String(effectiveAdmin));
      form.append("check_private", String(effectivePrivate));
      form.append("admin_files", JSON.stringify(adminFilesToSend));
      form.append("private_files", JSON.stringify(privateFilesToSend));
      form.append("check_mode", "bulk");
      form.append("bulk_run_id", bulkRunId);
      const controller = new AbortController();
      bulkRequestControllerRef.current = controller;

      try {
        const { data } = await api.post<PlagiarismReport>("/check/", form, {
          signal: controller.signal,
        });
        const normalized = normalizeReportPayload(data);
        const pdfUrl = URL.createObjectURL(bulkFiles[i]);
        setBulkResults((prev) =>
          prev.map((r, idx) =>
            idx === i ? { ...r, status: "completed", report: normalized, pdfUrl } : r
          )
        );
        completedCount += 1;
          if (selectedBulkResult === null) {
            setSelectedBulkResult(i);
            setReport(normalized);
            setReportPdfUrl(pdfUrl);
          }
      } catch (err: unknown) {
        if (isAbortError(err)) {
          setBulkResults((prev) =>
            prev.map((r, idx) =>
              idx === i ? { ...r, status: "cancelled", error: "Stopped by user" } : r
            )
          );
          break;
        }

        interface AxiosErr {
          response?: { data?: { detail?: string } };
        }
        const ae = err as AxiosErr;
        const msg = ae.response?.data?.detail || "Check failed";
        setBulkResults((prev) =>
          prev.map((r, idx) =>
            idx === i ? { ...r, status: "failed", error: msg } : r
          )
        );
      } finally {
        bulkRequestControllerRef.current = null;
      }
    }

    setBulkProcessing(false);
    setBulkCurrentIndex(-1);
    setProgressStep(0);

    if (bulkAbortRef.current) {
      toast("Bulk check stopped.");
    } else {
      toast.success(`Bulk check finished — ${completedCount} file(s) processed.`);
    }
    setTimeout(() => {
      reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 300);
  };

  const stopBulkCheck = () => {
    bulkAbortRef.current = true;
    bulkRequestControllerRef.current?.abort();
  };

  const viewBulkReport = (index: number) => {
    const r = bulkResults[index];
    if (r?.report) {
      setReport(r.report);
      setReportPdfUrl(r.pdfUrl ?? null);
      setSelectedBulkResult(index);
      setTimeout(() => {
        reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 200);
    }
  };

  const switchMode = (newMode: CheckMode) => {
    if (loading || bulkProcessing) return;
    if (newMode === mode) return;
    setMode(newMode);
    setFile(null);
    setReport(null);
    setError("");
    setTextInput("");
    setBulkFiles([]);
    setBulkResults([]);
    setSelectedBulkResult(null);
    if (reportPdfUrl) URL.revokeObjectURL(reportPdfUrl);
    setReportPdfUrl(null);
  };

  // Determine if any report is showing (single or bulk)
  const hasReport = report !== null;
  const hasPdfReport = hasReport && mode !== "text";

  return (
    <div className={`mx-auto px-4 sm:px-6 lg:px-8 py-8 ${hasPdfReport ? 'max-w-[100rem]' : 'max-w-6xl'}`}>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Header + Mode Toggle */}
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-zinc-100">
              Plagiarism Check
            </h1>
            <p className="text-slate-500 dark:text-zinc-400 mt-1">
              {mode === "bulk"
                ? `Upload up to ${MAX_BULK_FILES} documents for sequential analysis`
                : mode === "text"
                ? "Paste text to analyze against our reference corpus"
                : "Upload a document to analyze against our reference corpus"}
            </p>
          </div>

          {/* Toggle Pills */}
          <div className="flex items-center rounded-xl bg-slate-100 dark:bg-zinc-800 p-1 gap-1">
            {([
              { key: "single" as const, label: "Single", icon: FileText },
              { key: "bulk" as const, label: "Bulk", icon: Layers },
              { key: "text" as const, label: "Text", icon: Type },
            ]).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => switchMode(key)}
                disabled={loading || bulkProcessing}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                  mode === key
                    ? "bg-white dark:bg-zinc-700 text-blue-600 dark:text-blue-400 shadow-sm"
                    : "text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-300"
                } disabled:opacity-50`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Upload Card */}
        <motion.div variants={itemVariants} className="glass rounded-2xl p-6 sm:p-8 pb-28 sm:pb-8">

          {/* ── SINGLE MODE ───────────────────────────────────────── */}
          {mode === "single" && (
            <>
              <UploadZone onFile={setFile} label="Drop your PDF here, or click to browse" showRecentFiles={false} />

              <AnimatePresence>
                {file && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-800 flex items-center justify-center">
                        <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-800 dark:text-zinc-100 truncate">
                          {file.name}
                        </p>
                        <p className="text-sm text-slate-500">
                          {(file.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <button
                        onClick={() => setFile(null)}
                        className="p-2 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-800/50 text-blue-600 dark:text-blue-400 transition-colors"
                      >
                        <span className="sr-only">Remove</span>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* ── BULK MODE ─────────────────────────────────────────── */}
          {mode === "bulk" && (
            <>
              <UploadZone
                onFile={handleBulkFile}
                label={`Drop up to ${MAX_BULK_FILES} PDFs here, or click to browse`}
                multiple
                showRecentFiles={false}
              />

              {/* Bulk file queue */}
              <AnimatePresence>
                {bulkFiles.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm font-medium text-slate-600 dark:text-zinc-400">
                        {bulkFiles.length} file{bulkFiles.length !== 1 ? "s" : ""} queued
                      </p>
                      {!bulkProcessing && (
                        <button
                          onClick={clearBulkFiles}
                          className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Clear all
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {bulkFiles.map((bf, i) => {
                        const result = bulkResults[i];
                        return (
                          <motion.div
                            key={`${bf.name}-${bf.size}`}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 10 }}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                              result?.status === "completed"
                                ? "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800"
                                : result?.status === "cancelled"
                                ? "bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800"
                                : result?.status === "processing"
                                ? "bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700"
                                : result?.status === "failed"
                                ? "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800"
                                : "bg-slate-50 dark:bg-zinc-800/50 border-slate-200 dark:border-white/10"
                            }`}
                          >
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0">
                              {result?.status === "completed" ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                              ) : result?.status === "cancelled" ? (
                                <AlertCircle className="w-5 h-5 text-amber-500" />
                              ) : result?.status === "processing" ? (
                                <motion.div
                                  className="w-5 h-5 border-2 border-blue-300 border-t-blue-600 rounded-full"
                                  animate={{ rotate: 360 }}
                                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                />
                              ) : result?.status === "failed" ? (
                                <AlertCircle className="w-5 h-5 text-red-500" />
                              ) : (
                                <FileText className="w-4 h-4 text-slate-400" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-700 dark:text-zinc-200 truncate">
                                {bf.name}
                              </p>
                              <p className="text-xs text-slate-400 dark:text-zinc-500">
                                {(bf.size / 1024).toFixed(1)} KB
                                {result?.status === "completed" && result.report && (
                                  <span className={`ml-2 font-semibold ${
                                    result.report.overall_plagiarism_percent >= 70 ? "text-red-500" :
                                    result.report.overall_plagiarism_percent >= 40 ? "text-amber-500" :
                                    "text-emerald-500"
                                  }`}>
                                    {result.report.overall_plagiarism_percent}% plagiarism
                                  </span>
                                )}
                                {result?.status === "failed" && (
                                  <span className="ml-2 text-red-500">{result.error}</span>
                                )}
                                {result?.status === "cancelled" && (
                                  <span className="ml-2 text-amber-500">{result.error}</span>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-1">
                              {!bulkProcessing && (
                                <button
                                  onClick={() => removeBulkFile(i)}
                                  className="p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 transition-colors"
                                  title="Remove file"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* ── TEXT MODE ─────────────────────────────────────────── */}
          {mode === "text" && (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="text-input"
                    className="text-sm font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Paste or type your text below
                  </label>
                  <span
                    className={`text-xs font-medium ${
                      textInput.length > MAX_TEXT_LENGTH
                        ? "text-red-500"
                        : textInput.length > MAX_TEXT_LENGTH * 0.9
                        ? "text-amber-500"
                        : "text-slate-400 dark:text-zinc-500"
                    }`}
                  >
                    {textInput.length.toLocaleString()} / {MAX_TEXT_LENGTH.toLocaleString()}
                  </span>
                </div>

                <textarea
                  id="text-input"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Paste the text you want to check for plagiarism..."
                  rows={10}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-zinc-800/50 px-4 py-3 text-sm text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-400 dark:focus:border-blue-500 resize-y transition-colors"
                />

                {textInput.length > 0 && (
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-400 dark:text-zinc-500">
                      ~{Math.ceil(textInput.split(/\s+/).filter(Boolean).length)} words
                    </p>
                    <button
                      onClick={() => setTextInput("")}
                      className="text-xs text-red-500 hover:text-red-600 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear text
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Dataset toggles — same for all modes */}
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-white/10">
            <DatasetToggles
              checkAdmin={checkAdmin}
              checkPrivate={checkPrivate}
              onToggleAdmin={setCheckAdmin}
              onTogglePrivate={setCheckPrivate}
              adminFiles={adminFiles}
              privateFiles={privateFiles}
              adminFilesLoading={adminFilesLoading}
              privateFilesLoading={privateFilesLoading}
              selectedAdminFiles={selectedAdminFiles}
              selectedPrivateFiles={selectedPrivateFiles}
              onSelectedAdminFilesChange={setSelectedAdminFiles}
              onSelectedPrivateFilesChange={setSelectedPrivateFiles}
            />
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-4 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-sm flex items-center gap-2"
              >
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Action Button ─────────────────────────────────────── */}
          {mode === "single" && (
            <motion.button
              onClick={handleCheck}
              disabled={!file || loading}
              className="mt-6 hidden sm:flex w-full py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed items-center justify-center gap-2 transition-all"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? (
                <>
                  <motion.div
                    className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                  Analyzing...
                </>
              ) : (
                <>
                  <FileSearch className="w-5 h-5" />
                  Run Plagiarism Check
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </motion.button>
          )}

          {mode === "bulk" && (
            <div className="mt-6 hidden sm:flex gap-3">
              <motion.button
                onClick={handleBulkCheck}
                disabled={bulkFiles.length < MIN_BULK_FILES || bulkProcessing}
                className="flex-1 py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {bulkProcessing ? (
                  <>
                    <motion.div
                      className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    />
                    Processing {bulkCurrentIndex + 1}/{bulkFiles.length}...
                  </>
                ) : (
                  <>
                    <Layers className="w-5 h-5" />
                    Run Bulk Check ({bulkFiles.length} file{bulkFiles.length !== 1 ? "s" : ""})
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </motion.button>
              {bulkProcessing && (
                <motion.button
                  onClick={stopBulkCheck}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-4 px-6 rounded-xl bg-red-500 hover:bg-red-600 text-white font-semibold shadow-lg disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
                >
                  Stop
                </motion.button>
              )}
            </div>
          )}

          {mode === "text" && (
            <motion.button
              onClick={handleTextCheck}
              disabled={textInput.trim().length === 0 || textInput.length > MAX_TEXT_LENGTH || loading}
              className="mt-6 hidden sm:flex w-full py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-semibold shadow-lg shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed items-center justify-center gap-2 transition-all"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? (
                <>
                  <motion.div
                    className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  />
                  Analyzing...
                </>
              ) : (
                <>
                  <Type className="w-5 h-5" />
                  Check Text for Plagiarism
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </motion.button>
          )}
        </motion.div>

        {/* Sticky mobile action button */}
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="sm:hidden fixed bottom-4 left-4 right-4 z-30"
        >
          {mode === "single" && (
            <motion.button
              onClick={handleCheck}
              disabled={!file || loading}
              className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold shadow-xl shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              whileTap={{ scale: 0.98 }}
            >
              {loading ? "Analyzing..." : "Run Plagiarism Check"}
            </motion.button>
          )}

          {mode === "bulk" && (
            <div className="flex gap-2">
              <motion.button
                onClick={bulkProcessing ? stopBulkCheck : handleBulkCheck}
                disabled={bulkFiles.length < MIN_BULK_FILES && !bulkProcessing}
                className={`flex-1 py-4 px-6 rounded-xl text-white font-semibold shadow-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
                  bulkProcessing
                    ? "bg-red-500 shadow-red-500/25"
                    : "bg-gradient-to-r from-blue-600 to-blue-700 shadow-blue-500/25"
                }`}
                whileTap={{ scale: 0.98 }}
              >
                {bulkProcessing ? `Stop (${bulkCurrentIndex + 1}/${bulkFiles.length})` : `Run Bulk (${bulkFiles.length})`}
              </motion.button>
            </div>
          )}

          {mode === "text" && (
            <motion.button
              onClick={handleTextCheck}
              disabled={textInput.trim().length === 0 || textInput.length > MAX_TEXT_LENGTH || loading}
              className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold shadow-xl shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              whileTap={{ scale: 0.98 }}
            >
              {loading ? "Analyzing..." : "Check Text for Plagiarism"}
            </motion.button>
          )}
        </motion.div>

        {/* ── Progress Card ────────────────────────────────────── */}
        <AnimatePresence>
          {/* Single / Text mode progress */}
          {mode !== "bulk" && loading && (
            <motion.div
              ref={progressRef}
              key="single-progress"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="glass rounded-2xl p-6 sm:p-8"
            >
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-6">
                Analysis in Progress
              </h3>
              <AIProgressTimeline steps={PROGRESS_STEPS} currentStep={progressStep} />
              <p className="mt-6 text-xs text-slate-400 text-center">
                This may take a few minutes depending on document length and complexity.
              </p>
            </motion.div>
          )}

          {/* Bulk mode progress */}
          {mode === "bulk" && bulkProcessing && (
            <motion.div
              ref={progressRef}
              key="bulk-progress"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="glass rounded-2xl p-6 sm:p-8"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">
                  Bulk Analysis — File {bulkCurrentIndex + 1} of {bulkFiles.length}
                </h3>
                <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                  {bulkResults.filter((r) => r.status === "completed").length} completed
                </span>
              </div>

              {/* Overall progress bar */}
              <div className="mb-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mb-1">
                  <span>Overall progress</span>
                  <span>{Math.round(((bulkCurrentIndex) / bulkFiles.length) * 100)}%</span>
                </div>
                <div className="h-2 bg-slate-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${((bulkCurrentIndex) / bulkFiles.length) * 100}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                  />
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-zinc-400 mb-4">
                Currently processing: <span className="font-medium text-slate-800 dark:text-zinc-200">{bulkFiles[bulkCurrentIndex]?.name}</span>
              </p>

              <AIProgressTimeline steps={PROGRESS_STEPS} currentStep={progressStep} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Bulk Results Summary ──────────────────────────────── */}
        <AnimatePresence>
          {mode === "bulk" && bulkResults.length > 0 && !bulkProcessing && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="glass rounded-2xl p-6 sm:p-8"
            >
              <h3 className="text-lg font-semibold text-slate-800 dark:text-zinc-100 mb-4">
                Bulk Check Results
              </h3>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="text-center p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/10">
                  <p className="text-2xl font-bold text-emerald-600">
                    {bulkResults.filter((r) => r.status === "completed").length}
                  </p>
                  <p className="text-xs text-emerald-600/70">Completed</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-red-50 dark:bg-red-900/10">
                  <p className="text-2xl font-bold text-red-500">
                    {bulkResults.filter((r) => r.status === "failed").length}
                  </p>
                  <p className="text-xs text-red-500/70">Failed</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-blue-50 dark:bg-blue-900/10">
                  <p className="text-2xl font-bold text-blue-600">
                    {(() => {
                      const completed = bulkResults.filter((r) => r.status === "completed" && r.report);
                      if (completed.length === 0) return "—";
                      const avg = completed.reduce((sum, r) => sum + (r.report?.overall_plagiarism_percent ?? 0), 0) / completed.length;
                      return `${Math.round(avg)}%`;
                    })()}
                  </p>
                  <p className="text-xs text-blue-600/70">Avg. Plagiarism</p>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-5 dark:border-white/10">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
                    Reports From This Bulk Run
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    Select a completed file to open its full report below.
                  </p>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {bulkResults.map((result, index) => {
                    const isSelected = selectedBulkResult === index;

                    return (
                      <div
                        key={`${result.fileName}-${index}-viewer`}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                          isSelected
                            ? "border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20"
                            : "border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-zinc-800/40"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800 dark:text-zinc-100">
                            {result.fileName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-zinc-400">
                            {result.status === "completed" && result.report
                              ? `${result.report.overall_plagiarism_percent}% plagiarism detected`
                              : result.status === "failed"
                              ? result.error ?? "Check failed"
                              : "Not available"}
                          </p>
                        </div>

                        {result.status === "completed" ? (
                          <button
                            onClick={() => viewBulkReport(index)}
                            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                              isSelected
                                ? "bg-blue-600 text-white hover:bg-blue-700"
                                : "bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-600"
                            }`}
                          >
                            {isSelected ? "Viewing" : "View report"}
                          </button>
                        ) : (
                          <span className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                            {result.status === "failed" ? "Failed" : result.status}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Report — uses widened container for full-width PDF viewing */}
        <AnimatePresence>
          {report && (
            <motion.div
              ref={reportRef}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5 }}
            >
              {mode === "bulk" && selectedBulkResult !== null && (
                <p className="text-sm text-slate-500 dark:text-zinc-400 mb-3">
                  Viewing report for: <span className="font-medium text-slate-700 dark:text-zinc-200">{bulkResults[selectedBulkResult]?.fileName}</span>
                </p>
              )}
              <ReportViewer report={report} pdfUrl={reportPdfUrl} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
