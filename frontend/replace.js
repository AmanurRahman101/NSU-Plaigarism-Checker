const fs = require('fs');
let code = fs.readFileSync('src/pages/CheckPage.tsx', 'utf8');
code = code.replace(/\{mode === \x22bulk\x22[\s\S]*?<ReportViewer report=\{report\} pdfUrl=\{reportPdfUrl\} \/>/, 
\                {mode === "bulk" && selectedBulkResult !== null && (
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm text-slate-500 dark:text-zinc-400">
                      Viewing report for: <span className="font-medium text-slate-700 dark:text-zinc-200">{bulkResults[selectedBulkResult]?.fileName}</span>
                    </p>
                    <button
                      onClick={() => {
                        setFile(null);
                        setReport(null);
                        setError("");
                        setTextInput("");
                        setBulkFiles([]);
                        setBulkResults([]);
                        setSelectedBulkResult(null);
                        setActiveCheckJob(null);
                        if (reportPdfUrl) URL.revokeObjectURL(reportPdfUrl);
                        setReportPdfUrl(null);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-sm font-medium hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
                    >
                      Start New
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {mode !== "bulk" && (
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-slate-800 dark:text-zinc-100">Analysis Results</h2>
                    <button
                      onClick={() => {
                        setFile(null);
                        setReport(null);
                        setError("");
                        setTextInput("");
                        setBulkFiles([]);
                        setBulkResults([]);
                        setSelectedBulkResult(null);
                        setActiveCheckJob(null);
                        if (reportPdfUrl) URL.revokeObjectURL(reportPdfUrl);
                        setReportPdfUrl(null);
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-sm font-medium hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
                    >
                      Start New Check
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
                <ReportViewer report={report} pdfUrl={reportPdfUrl} />\);
fs.writeFileSync('src/pages/CheckPage.tsx', code);
