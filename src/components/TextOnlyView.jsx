/**
 * TextOnlyView – brutalist plain-text analysis view.
 *
 * Shows the raw, stripped text of the submission with inline
 * similarity annotations in a monospace, terminal-style layout.
 * No rounded corners. No shadows. Dense information display.
 */

const TEXT_LINES = [
  { id: 1, text: 'Plagiarism is the representation of another author\'s language, thoughts,', match: 12, source: 'Wikipedia' },
  { id: 2, text: 'ideas, or expressions as one\'s own original work. In educational contexts,', match: 12, source: 'Wikipedia' },
  { id: 3, text: 'plagiarism is prohibited under academic integrity policies.', match: 12, source: 'Wikipedia' },
  { id: 4, text: '', match: 0, source: null },
  { id: 5, text: 'This paper investigates the frequency and methods of academic misconduct', match: 0, source: null },
  { id: 6, text: 'among undergraduate students at North South University over the period', match: 0, source: null },
  { id: 7, text: '2019–2023.', match: 0, source: null },
  { id: 8, text: '', match: 0, source: null },
  { id: 9, text: 'According to recent surveys, nearly one-third of students admitted to', match: 8, source: 'J.Higher Ed.' },
  { id: 10, text: 'copying text from internet sources without proper citation, a finding', match: 8, source: 'J.Higher Ed.' },
  { id: 11, text: 'consistent with broader studies in higher education.', match: 8, source: 'J.Higher Ed.' },
  { id: 12, text: '', match: 0, source: null },
  { id: 13, text: 'Our methodology involves automated text comparison against a corpus of', match: 0, source: null },
  { id: 14, text: '50 million academic documents using n-gram similarity scoring and cosine', match: 0, source: null },
  { id: 15, text: 'distance metrics.', match: 0, source: null },
  { id: 16, text: '', match: 0, source: null },
  { id: 17, text: 'The results indicate a 28% overall similarity index, with the highest', match: 5, source: 'ResearchGate' },
  { id: 18, text: 'density of matched content found in the literature review section of', match: 5, source: 'ResearchGate' },
  { id: 19, text: 'submitted assignments.', match: 5, source: 'ResearchGate' },
  { id: 20, text: '', match: 0, source: null },
  { id: 21, text: 'Future work will explore machine-learning approaches to detecting', match: 3, source: 'IEEE Trans.' },
  { id: 22, text: 'paraphrased plagiarism, which currently evades simple string-matching', match: 3, source: 'IEEE Trans.' },
  { id: 23, text: 'algorithms described in prior IEEE publications.', match: 3, source: 'IEEE Trans.' },
];

function matchBg(match) {
  if (match >= 10) return 'bg-red-200';
  if (match >= 7)  return 'bg-orange-100';
  if (match >= 4)  return 'bg-yellow-100';
  if (match >= 1)  return 'bg-blue-100';
  return '';
}

export default function TextOnlyView() {
  return (
    <div className="flex flex-1 overflow-hidden bg-[#1e1e1e]">
      {/* ── Text panel ────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Panel header */}
        <div className="border border-gray-500 bg-[#333] text-white text-[11px] font-bold px-3 py-1 mb-3 flex justify-between uppercase tracking-wide">
          <span>TEXT-ONLY VIEW</span>
          <span className="text-gray-400 normal-case font-normal">
            Lines: {TEXT_LINES.filter((l) => l.text).length} &nbsp;|&nbsp; Chars: 1,204
          </span>
        </div>

        {/* Line table */}
        <table className="w-full border-collapse text-[12px] font-mono">
          <thead>
            <tr className="bg-[#444] text-gray-300 text-[10px] uppercase tracking-wide">
              <th className="border border-gray-600 px-2 py-1 text-right w-10">Ln</th>
              <th className="border border-gray-600 px-2 py-1 text-left">Text</th>
              <th className="border border-gray-600 px-2 py-1 text-center w-16">Match</th>
              <th className="border border-gray-600 px-2 py-1 text-left w-32">Source</th>
            </tr>
          </thead>
          <tbody>
            {TEXT_LINES.map((line) => (
              <tr
                key={line.id}
                className={`${matchBg(line.match)} border-b border-gray-700`}
              >
                <td className="border border-gray-700 px-2 py-0.5 text-right text-gray-500 select-none">
                  {line.text ? line.id : ''}
                </td>
                <td className="border border-gray-700 px-2 py-0.5 text-gray-900 whitespace-pre">
                  {line.text || <span className="text-transparent select-none">.</span>}
                </td>
                <td className="border border-gray-700 px-2 py-0.5 text-center font-bold">
                  {line.match > 0 && (
                    <span className="text-red-800">{line.match}%</span>
                  )}
                </td>
                <td className="border border-gray-700 px-2 py-0.5 text-gray-700 text-[10px]">
                  {line.source || ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Stats sidebar ─────────────────────────────────── */}
      <div className="w-52 border-l border-gray-600 bg-[#2a2a2a] text-white overflow-y-auto">
        <div className="h-8 bg-[#444] text-[11px] font-bold flex items-center px-3 uppercase tracking-wide border-b border-gray-600">
          Statistics
        </div>

        <div className="divide-y divide-gray-700 text-[11px]">
          {[
            ['Total lines', TEXT_LINES.length],
            ['Non-empty', TEXT_LINES.filter((l) => l.text).length],
            ['Matched lines', TEXT_LINES.filter((l) => l.match > 0).length],
            ['Unique sources', '4'],
            ['Similarity', '28%'],
          ].map(([label, value]) => (
            <div key={label} className="px-3 py-2 flex justify-between">
              <span className="text-gray-400">{label}</span>
              <span className="font-bold text-white">{value}</span>
            </div>
          ))}
        </div>

        <div className="border-t border-gray-600 mt-2 px-3 py-2">
          <p className="text-[10px] text-gray-500 uppercase mb-1">Match distribution</p>
          {[
            { label: 'High (≥10%)', count: TEXT_LINES.filter((l) => l.match >= 10).length, color: 'bg-red-500' },
            { label: 'Med (7–9%)', count: TEXT_LINES.filter((l) => l.match >= 7 && l.match < 10).length, color: 'bg-orange-400' },
            { label: 'Low (1–6%)', count: TEXT_LINES.filter((l) => l.match >= 1 && l.match < 7).length, color: 'bg-yellow-400' },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-2 mb-1">
              <span className={`w-3 h-3 inline-block ${row.color}`} />
              <span className="text-gray-300 text-[10px] flex-1">{row.label}</span>
              <span className="text-white font-bold text-[10px]">{row.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
