import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import api from "../api/client";
import type { PlagiarismReport } from "../types";
import UploadZone from "../components/upload/UploadZone";
import DatasetToggles from "../components/upload/DatasetToggles";
import ReportViewer from "../components/report/ReportViewer";

const PROGRESS_STEPS = [
  "Uploading document...",
  "Extracting text from PDF...",
  "Analyzing pages and sentences...",
  "Querying vector database...",
  "Generating AI explanations...",
  "Compiling final report...",
];

export default function CheckPage() {
  const [file, setFile] = useState<File | null>(null);
  const [checkAdmin, setCheckAdmin] = useState(true);
  const [checkPrivate, setCheckPrivate] = useState(true);
  const [report, setReport] = useState<PlagiarismReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [progressStep, setProgressStep] = useState(0);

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

  const handleCheck = async () => {
    if (!file) return;
    if (!checkAdmin && !checkPrivate) {
      setError("Select at least one dataset to check against.");
      return;
    }
    setError("");
    setLoading(true);
    setReport(null);

    const form = new FormData();
    form.append("file", file);
    form.append("check_admin", String(checkAdmin));
    form.append("check_private", String(checkPrivate));

    try {
      const { data } = await api.post<PlagiarismReport>("/check/", form);
      setReport(data);
      toast.success(`Check complete — ${data.overall_plagiarism_percent}% plagiarism detected. Saved to history.`);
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
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
        Plagiarism Check
      </h1>

      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow p-6 space-y-4">
        <UploadZone onFile={setFile} />

        {file && (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Selected: <span className="font-medium">{file.name}</span> (
            {(file.size / 1024).toFixed(1)} KB)
          </p>
        )}

        <DatasetToggles
          checkAdmin={checkAdmin}
          checkPrivate={checkPrivate}
          onToggleAdmin={setCheckAdmin}
          onTogglePrivate={setCheckPrivate}
        />

        {error && (
          <div className="bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-sm p-3 rounded-lg border border-red-200 dark:border-red-800">
            {error}
          </div>
        )}

        <button
          onClick={handleCheck}
          disabled={!file || loading}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded-lg transition disabled:opacity-50"
        >
          {loading ? "Analysing..." : "Run Check"}
        </button>
      </div>

      {/* Multi-step progress indicator */}
      {loading && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow p-6">
          <div className="space-y-3">
            {PROGRESS_STEPS.map((step, idx) => (
              <div key={idx} className="flex items-center gap-3">
                {idx < progressStep ? (
                  <svg className="w-5 h-5 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                ) : idx === progressStep ? (
                  <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin flex-shrink-0" />
                ) : (
                  <div className="w-5 h-5 rounded-full border-2 border-slate-200 dark:border-slate-600 flex-shrink-0" />
                )}
                <span
                  className={`text-sm ${
                    idx < progressStep
                      ? "text-green-600 dark:text-green-400 line-through"
                      : idx === progressStep
                        ? "text-blue-600 dark:text-blue-400 font-medium"
                        : "text-slate-400"
                  }`}
                >
                  {step}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-400 text-center">
            This may take a few minutes depending on document length.
          </p>
        </div>
      )}

      {report && <ReportViewer report={report} />}
    </div>
  );
}
