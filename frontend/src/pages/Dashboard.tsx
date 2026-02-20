import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/client";
import type { CheckHistoryItem } from "../types";

export default function Dashboard() {
  const { fullName, role, isAdmin } = useAuth();
  const [recentChecks, setRecentChecks] = useState<CheckHistoryItem[]>([]);

  useEffect(() => {
    api
      .get<CheckHistoryItem[]>("/check/history")
      .then(({ data }) => setRecentChecks(data.slice(0, 3)))
      .catch(() => {});
  }, []);

  const pctColor = (pct: number) => {
    if (pct >= 50) return "text-red-600";
    if (pct >= 25) return "text-yellow-600";
    if (pct > 0) return "text-blue-600";
    return "text-green-600";
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">
          Welcome, {fullName}
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Role: <span className="capitalize font-medium">{role}</span>
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Check card */}
        <Link
          to="/check"
          className="block bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 shadow hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold text-blue-700 dark:text-blue-400">
            Check for Plagiarism
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm">
            Upload a PDF and compare it against the reference corpus. Choose
            which datasets to search.
          </p>
        </Link>

        {/* My References card */}
        <Link
          to="/my-references"
          className="block bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 shadow hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold text-green-700 dark:text-green-400">
            My References
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm">
            Upload your own reference PDFs to build a private dataset that only
            you can search against.
          </p>
        </Link>

        {/* History card */}
        <Link
          to="/history"
          className="block bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 shadow hover:shadow-lg transition"
        >
          <h2 className="text-xl font-semibold text-amber-700 dark:text-amber-400">
            Check History
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm">
            Review past plagiarism reports and re-view detailed results.
          </p>
        </Link>

        {/* Admin card */}
        {isAdmin && (
          <Link
            to="/admin"
            className="block bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 shadow hover:shadow-lg transition"
          >
            <h2 className="text-xl font-semibold text-purple-700 dark:text-purple-400">
              Admin Panel
            </h2>
            <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm">
              Upload reference papers to the global corpus and manage users.
            </p>
          </Link>
        )}
      </div>

      {/* Recent checks */}
      {recentChecks.length > 0 && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              Recent Checks
            </h2>
            <Link
              to="/history"
              className="text-xs text-blue-600 hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="space-y-2">
            {recentChecks.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700 last:border-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                    {item.document_name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`font-bold text-sm ${pctColor(item.overall_plagiarism_percent)}`}
                >
                  {item.overall_plagiarism_percent}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
