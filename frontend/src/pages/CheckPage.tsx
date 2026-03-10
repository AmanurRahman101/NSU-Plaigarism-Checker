import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import { FileSearch, AlertCircle, CheckCircle2, Sparkles, ArrowRight, FileText, Shield } from "lucide-react";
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

  // Cycle through progress steps while loading
  useEffect(() => {
    if (!loading) {
      setProgressStep(0);
      return;
    }
    const interval = setInterval(() => {
      setProgressStep((prev) =>
        prev < PROGRESS_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 4000);
    return () => clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    return () => {
      if (reportPdfUrl) {
        URL.revokeObjectURL(reportPdfUrl);
      }
    };
  }, [reportPdfUrl]);

  const handleCheck = async () => {
    if (!file) return;
    setError("");
    setLoading(true);
    setReport(null);
    if (reportPdfUrl) {
      URL.revokeObjectURL(reportPdfUrl);
      setReportPdfUrl(null);
    }

    // If a dataset is enabled but ALL its files are selected, send empty
    // array so the backend uses the faster owner-only filter.
    const adminFilesToSend =
      checkAdmin && selectedAdminFiles.length > 0 && selectedAdminFiles.length < adminFiles.length
        ? selectedAdminFiles
        : [];
    const privateFilesToSend =
      checkPrivate && selectedPrivateFiles.length > 0 && selectedPrivateFiles.length < privateFiles.length
        ? selectedPrivateFiles
        : [];

    // If a dataset is toggled on but user explicitly deselected every file, treat it as off
    const effectiveAdmin = checkAdmin && selectedAdminFiles.length > 0;
    const effectivePrivate = checkPrivate && selectedPrivateFiles.length > 0;

    if (!effectiveAdmin && !effectivePrivate) {
      setError("Select at least one file from a dataset to check against.");
      setLoading(false);
      return;
    }

    // Scroll to the progress card
    setTimeout(() => {
      progressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);

    const form = new FormData();
    form.append("file", file);
    form.append("check_admin", String(effectiveAdmin));
    form.append("check_private", String(effectivePrivate));
    form.append("admin_files", JSON.stringify(adminFilesToSend));
    form.append("private_files", JSON.stringify(privateFilesToSend));

    try {
      const { data } = await api.post<PlagiarismReport>("/check/", form);
      setReport(normalizeReportPayload(data));
      setReportPdfUrl(URL.createObjectURL(file));
      toast.success(`Check complete — ${data.overall_plagiarism_percent}% plagiarism detected.`);
      // Scroll to the report after it renders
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

  return (
    <div className={`mx-auto px-4 sm:px-6 lg:px-8 py-8 ${report ? 'max-w-[100rem]' : 'max-w-6xl'}`}>
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Header */}
        <motion.div variants={itemVariants}>
          <h1 className="text-3xl font-bold text-slate-800 dark:text-zinc-100">
            Plagiarism Check
          </h1>
          <p className="text-slate-500 dark:text-zinc-400 mt-1">
            Upload a document to analyze against our reference corpus
          </p>
        </motion.div>

        {/* Upload Card */}
        <motion.div variants={itemVariants} className="glass rounded-2xl p-6 sm:p-8 pb-28 sm:pb-8">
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
        </motion.div>

        {/* Sticky mobile action button */}
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="sm:hidden fixed bottom-4 left-4 right-4 z-30"
        >
          <motion.button
            onClick={handleCheck}
            disabled={!file || loading}
            className="w-full py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold shadow-xl shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            whileTap={{ scale: 0.98 }}
          >
            {loading ? "Analyzing..." : "Run Plagiarism Check"}
          </motion.button>
        </motion.div>

        {/* Progress Card */}
        <AnimatePresence>
          {loading && (
            <motion.div
              ref={progressRef}
              key={`${report?.document_name ?? "report"}-${reportPdfUrl ?? "no-pdf"}`}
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
              <ReportViewer report={report} pdfUrl={reportPdfUrl} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
