import { useState } from "react";
import api from "../api/client";
import type { PlagiarismReport } from "../types";
import UploadZone from "../components/upload/UploadZone";
import DatasetToggles from "../components/upload/DatasetToggles";
import ReportViewer from "../components/report/ReportViewer";

export default function CheckPage() {
  const [file, setFile] = useState<File | null>(null);
  const [checkAdmin, setCheckAdmin] = useState(true);
  const [checkPrivate, setCheckPrivate] = useState(true);
  const [report, setReport] = useState<PlagiarismReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
    } catch (err: unknown) {
      interface AxiosErr {
        response?: { data?: { detail?: string } };
      }
      const ae = err as AxiosErr;
      setError(ae.response?.data?.detail || "Check failed. Is Ollama running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Plagiarism Check</h1>

      <div className="bg-white rounded-xl border border-slate-200 shadow p-6 space-y-4">
        <UploadZone onFile={setFile} />

        {file && (
          <p className="text-sm text-slate-600">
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
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded">
            {error}
          </div>
        )}

        <button
          onClick={handleCheck}
          disabled={!file || loading}
          className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded-lg transition disabled:opacity-50"
        >
          {loading ? "Analysing... (this may take a while)" : "Run Check"}
        </button>
      </div>

      {loading && (
        <div className="text-center py-12">
          <div className="inline-block w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
          <p className="mt-4 text-slate-500 text-sm">
            Running plagiarism analysis with AI... Please wait.
          </p>
        </div>
      )}

      {report && <ReportViewer report={report} />}
    </div>
  );
}
