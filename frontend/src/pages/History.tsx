import { useCallback, useEffect, useState } from "react";
import api from "../api/client";
import type {
  CheckHistoryItem,
  CheckHistoryDetail,
  PlagiarismReport,
} from "../types";
import ReportViewer from "../components/report/ReportViewer";

export default function History() {
  const [items, setItems] = useState<CheckHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeReport, setActiveReport] = useState<PlagiarismReport | null>(
    null
  );
  const [loadingReport, setLoadingReport] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<CheckHistoryItem[]>("/check/history");
      setItems(data);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const viewReport = async (id: number) => {
    setLoadingReport(true);
    setActiveReport(null);
    try {
      const { data } = await api.get<CheckHistoryDetail>(
        `/check/history/${id}`
      );
      const report: PlagiarismReport = JSON.parse(data.report_json);
      setActiveReport(report);
    } catch {
      /* ignore */
    } finally {
      setLoadingReport(false);
    }
  };

  const pctColor = (pct: number) => {
    if (pct >= 50) return "text-red-600 dark:text-red-400";
    if (pct >= 25) return "text-yellow-600 dark:text-yellow-400";
    if (pct > 0) return "text-blue-600 dark:text-blue-400";
    return "text-green-600 dark:text-green-400";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Check History</h1>
      <p className="text-slate-500 dark:text-slate-400 text-sm">
        Review your past plagiarism checks. Click &ldquo;View Report&rdquo; to
        see the full analysis.
      </p>

      {/* History table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-10 bg-slate-100 dark:bg-slate-700 rounded animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="p-8 text-sm text-slate-400 dark:text-slate-500 italic text-center">
            No checks yet. Run your first plagiarism check!
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-700 text-slate-500 dark:text-slate-300 text-xs uppercase tracking-wide">
                <th className="text-left px-5 py-3">Document</th>
                <th className="text-center px-3 py-3">Plagiarism</th>
                <th className="text-center px-3 py-3">Pages</th>
                <th className="text-center px-3 py-3">Flagged</th>
                <th className="text-left px-3 py-3">Date</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <td className="px-5 py-3 font-medium text-slate-700 dark:text-slate-200 max-w-xs truncate">
                    {item.document_name}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span
                      className={`font-bold ${pctColor(item.overall_plagiarism_percent)}`}
                    >
                      {item.overall_plagiarism_percent}%
                    </span>
                  </td>
                  <td className="px-3 py-3 text-center text-slate-500 dark:text-slate-400">
                    {item.total_pages}
                  </td>
                  <td className="px-3 py-3 text-center text-slate-500 dark:text-slate-400">
                    {item.total_flagged}/{item.total_sentences}
                  </td>
                  <td className="px-3 py-3 text-slate-400 dark:text-slate-500 text-xs whitespace-nowrap">
                    {new Date(item.created_at).toLocaleString()}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      onClick={() => viewReport(item.id)}
                      className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium text-xs transition"
                    >
                      View Report
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Report viewer */}
      {loadingReport && (
        <div className="text-center py-8">
          <div className="inline-block w-8 h-8 border-4 border-blue-200 dark:border-blue-800 border-t-blue-600 dark:border-t-blue-400 rounded-full animate-spin" />
          <p className="mt-3 text-slate-500 dark:text-slate-400 text-sm">Loading report...</p>
        </div>
      )}

      {activeReport && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold text-slate-700 dark:text-slate-200">
              Report Details
            </h2>
            <button
              onClick={() => setActiveReport(null)}
              className="text-xs text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition"
            >
              Close Report
            </button>
          </div>
          <ReportViewer report={activeReport} />
        </div>
      )}
    </div>
  );
}
