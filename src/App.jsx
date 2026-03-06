import { useState } from 'react';
import DocumentView from './components/DocumentView';
import TextOnlyView from './components/TextOnlyView';

/**
 * App – iThenticate legacy brutalist shell.
 *
 * Architecture rules enforced here:
 *  • NO rounded corners (rounded-lg / rounded-md / rounded-full forbidden)
 *  • NO circular progress charts
 *  • NO floating cards or soft shadows (shadow-sm / shadow-md forbidden)
 *  • All separators are 1 px solid borders, never empty whitespace
 *  • Root layout: h-screen w-screen flex flex-col overflow-hidden
 */

const DOCUMENT_TITLE = 'Academic Integrity – NSU Research Paper 2024.docx';
const SIMILARITY_INDEX = 28; // percent

export default function App() {
  const [viewMode, setViewMode] = useState('document'); // 'document' | 'text'

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">

      {/* ── 1. Top thin utility bar ─────────────────────── */}
      <div className="h-6 bg-[#333] text-white text-[10px] flex justify-between items-center px-4 flex-shrink-0">
        <span>iThenticate Document Viewer &nbsp;|&nbsp; Session: NSU-2024-0312</span>
        <span>User: faculty@northsouth.edu &nbsp;|&nbsp; <a href="#" className="underline">Help</a> &nbsp;|&nbsp; <a href="#" className="underline">Logout</a></span>
      </div>

      {/* ── 2. Main header bar ──────────────────────────── */}
      <div className="h-14 bg-white border-b border-gray-400 flex justify-between items-center px-6 flex-shrink-0">

        {/* Left: Text logo */}
        <div className="flex items-center gap-4">
          <span className="text-[22px] font-bold text-[#333] leading-none tracking-tight">
            ✓ iThenticate
          </span>
          <span className="border-l border-gray-400 pl-4 text-[11px] text-gray-500 uppercase tracking-widest">
            Originality Report
          </span>
        </div>

        {/* Center: Document title */}
        <div className="flex-1 mx-8 border border-gray-300 bg-gray-50 px-3 py-1">
          <p className="text-[11px] text-gray-500 uppercase tracking-wide leading-none mb-0.5">Document</p>
          <p className="text-[13px] text-gray-900 font-medium truncate">{DOCUMENT_TITLE}</p>
        </div>

        {/* Right: Similarity index block – strict rectangle, NO circular chart */}
        <div className="border-2 border-gray-400 bg-white flex items-center">
          <div className="px-3 py-2 border-r border-gray-400 bg-[#f5f5f5]">
            <p className="text-[9px] text-gray-500 uppercase tracking-widest leading-none mb-0.5">
              Similarity
            </p>
            <p
              className={`text-[28px] font-bold leading-none ${
                SIMILARITY_INDEX >= 25
                  ? 'text-red-700'
                  : SIMILARITY_INDEX >= 15
                  ? 'text-orange-600'
                  : 'text-green-700'
              }`}
            >
              {SIMILARITY_INDEX}%
            </p>
          </div>
          <div className="px-2 py-2 flex flex-col gap-1">
            <div className="h-1.5 bg-red-600" style={{ width: `${SIMILARITY_INDEX * 1.5}px` }} />
            <p className="text-[9px] text-gray-400 uppercase tracking-wide">Index</p>
          </div>
        </div>
      </div>

      {/* ── 3. Secondary toolbar (view switcher + actions) ── */}
      <div className="h-8 bg-[#eee] border-b border-gray-400 flex items-center px-6 gap-0 flex-shrink-0">
        {/* View mode tabs – sharp rectangle tabs, NOT pills */}
        <button
          onClick={() => setViewMode('document')}
          className={`h-full px-4 text-[11px] border-r border-gray-400 uppercase tracking-wide font-semibold ${
            viewMode === 'document'
              ? 'bg-white text-gray-900 border-t-2 border-t-[#c00]'
              : 'bg-[#eee] text-gray-500 hover:bg-gray-200'
          }`}
        >
          Document View
        </button>
        <button
          onClick={() => setViewMode('text')}
          className={`h-full px-4 text-[11px] border-r border-gray-400 uppercase tracking-wide font-semibold ${
            viewMode === 'text'
              ? 'bg-white text-gray-900 border-t-2 border-t-[#c00]'
              : 'bg-[#eee] text-gray-500 hover:bg-gray-200'
          }`}
        >
          Text Only
        </button>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Right-side action buttons – all rectangular */}
        {['Print', 'Export PDF', 'Flag', 'Grade'].map((action) => (
          <button
            key={action}
            className="h-6 px-3 text-[10px] border border-gray-400 bg-white text-gray-700 uppercase tracking-wide hover:bg-gray-100 ml-1"
          >
            {action}
          </button>
        ))}
      </div>

      {/* ── 4. Content area ─────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">
        {viewMode === 'document' ? <DocumentView /> : <TextOnlyView />}
      </div>

      {/* ── 5. Status bar ───────────────────────────────── */}
      <div className="h-5 bg-[#333] text-white text-[10px] flex justify-between items-center px-4 flex-shrink-0 border-t border-gray-600">
        <span>Status: Analysis complete &nbsp;|&nbsp; Processed: 2024-03-06 10:30 UTC</span>
        <span>iThenticate v2.4.1 &nbsp;|&nbsp; NSU Academic Integrity Office</span>
      </div>

    </div>
  );
}
