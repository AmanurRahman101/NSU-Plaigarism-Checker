/**
 * DocumentView – brutalist document panel layout.
 *
 * Layout: two-column flex split.
 *   Left  (flex-1): scrollable document text with highlighted source matches.
 *   Right (w-72):   match-list sidebar, 1 px border separating it from the document.
 *
 * All elements are sharp rectangles – no rounded corners, no soft shadows.
 */

const SAMPLE_MATCHES = [
  {
    id: 1,
    percent: 12,
    source: 'Wikipedia – Academic Plagiarism',
    url: 'https://en.wikipedia.org/wiki/Academic_plagiarism',
    color: 'bg-red-600',
  },
  {
    id: 2,
    percent: 8,
    source: 'Journal of Higher Education Vol.42',
    url: '#',
    color: 'bg-orange-500',
  },
  {
    id: 3,
    percent: 5,
    source: 'ResearchGate – NSU Submission 2023',
    url: '#',
    color: 'bg-yellow-500',
  },
  {
    id: 4,
    percent: 3,
    source: 'CrossRef – IEEE Transactions 2021',
    url: '#',
    color: 'bg-blue-500',
  },
];

const DOCUMENT_PARAGRAPHS = [
  {
    id: 'p1',
    matchId: 1,
    text: 'Plagiarism is the representation of another author\'s language, thoughts, ideas, or expressions as one\'s own original work. In educational contexts, plagiarism is prohibited under academic integrity policies.',
  },
  {
    id: 'p2',
    matchId: null,
    text: 'This paper investigates the frequency and methods of academic misconduct among undergraduate students at North South University over the period 2019–2023.',
  },
  {
    id: 'p3',
    matchId: 2,
    text: 'According to recent surveys, nearly one-third of students admitted to copying text from internet sources without proper citation, a finding consistent with broader studies in higher education.',
  },
  {
    id: 'p4',
    matchId: null,
    text: 'Our methodology involves automated text comparison against a corpus of 50 million academic documents using n-gram similarity scoring and cosine distance metrics.',
  },
  {
    id: 'p5',
    matchId: 3,
    text: 'The results indicate a 28% overall similarity index, with the highest density of matched content found in the literature review section of submitted assignments.',
  },
  {
    id: 'p6',
    matchId: 4,
    text: 'Future work will explore machine-learning approaches to detecting paraphrased plagiarism, which currently evades simple string-matching algorithms described in prior IEEE publications.',
  },
];

const MATCH_COLORS = {
  1: 'bg-red-200 border-l-4 border-red-600',
  2: 'bg-orange-100 border-l-4 border-orange-500',
  3: 'bg-yellow-100 border-l-4 border-yellow-500',
  4: 'bg-blue-100 border-l-4 border-blue-500',
};

export default function DocumentView() {
  return (
    <div className="flex flex-1 overflow-hidden">
      {/* ── Document pane ─────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto bg-white p-6">
        {/* Document meta bar */}
        <div className="border border-gray-400 bg-gray-100 px-3 py-1 mb-4 flex justify-between items-center">
          <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wide">
            SUBMITTED DOCUMENT
          </span>
          <span className="text-[11px] text-gray-500">Pages: 6 &nbsp;|&nbsp; Words: 1,842</span>
        </div>

        {/* Paragraphs */}
        <div className="space-y-3 text-[13px] leading-relaxed text-gray-900">
          {DOCUMENT_PARAGRAPHS.map((para) => (
            <p
              key={para.id}
              className={`px-2 py-1 ${
                para.matchId ? MATCH_COLORS[para.matchId] : ''
              }`}
            >
              {para.text}
            </p>
          ))}
        </div>

        {/* Legend */}
        <div className="mt-6 border-t border-gray-300 pt-3 flex flex-wrap gap-4">
          {SAMPLE_MATCHES.map((m) => (
            <span key={m.id} className="flex items-center gap-1 text-[11px]">
              <span className={`inline-block w-3 h-3 ${m.color}`} />
              {m.percent}% – {m.source}
            </span>
          ))}
        </div>
      </div>

      {/* ── Match sidebar ──────────────────────────────────── */}
      <div className="w-72 border-l border-gray-400 bg-[#f5f5f5] overflow-y-auto">
        {/* Sidebar header */}
        <div className="h-8 bg-[#444] text-white text-[11px] font-bold flex items-center px-3 uppercase tracking-wide">
          Sources ({SAMPLE_MATCHES.length})
        </div>

        {/* Match rows */}
        {SAMPLE_MATCHES.map((match, idx) => (
          <div
            key={match.id}
            className={`border-b border-gray-300 px-3 py-2 ${
              idx % 2 === 0 ? 'bg-white' : 'bg-[#f5f5f5]'
            }`}
          >
            {/* Percentage bar */}
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-gray-800">
                #{match.id} – {match.percent}%
              </span>
              <div
                className={`h-3 ${match.color}`}
                style={{ width: `${match.percent * 4}%` }}
              />
            </div>
            <a
              href={match.url}
              className="text-[11px] text-blue-700 underline break-all"
            >
              {match.source}
            </a>
          </div>
        ))}

        {/* Sidebar footer */}
        <div className="border-t border-gray-400 px-3 py-2 bg-gray-200">
          <p className="text-[10px] text-gray-600 uppercase tracking-wide">
            Total similarity
          </p>
          <p className="text-[20px] font-bold text-red-700 leading-tight">
            28%
          </p>
        </div>
      </div>
    </div>
  );
}
