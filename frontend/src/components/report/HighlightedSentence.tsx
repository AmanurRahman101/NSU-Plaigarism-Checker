import { useState } from "react";
import type { SentenceMatch } from "../../types";
import type { SourceColor } from "./ReportViewer";

interface Props {
  match: SentenceMatch;
  sourceIndex: number;
  sourceColor: SourceColor | null;
  isActive: boolean;
  isDimmed: boolean;
  onClick: () => void;
}

export default function HighlightedSentence({
  match,
  sourceIndex,
  sourceColor,
  isActive,
  isDimmed,
  onClick,
}: Props) {
  const [hovered, setHovered] = useState(false);
  const tagBg = sourceColor?.bg ?? "#94a3b8";

  return (
    <span
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`
        ithenticate-highlight
        ${isActive ? "ithenticate-highlight-active" : ""}
        ${isDimmed ? "ithenticate-highlight-dimmed" : ""}
        inline cursor-pointer relative
      `}
      style={{
        backgroundColor: isDimmed ? "transparent" : "#FFF3CD",
        borderBottom: isDimmed
          ? "1px dashed rgba(148,163,184,0.3)"
          : "2px solid #FFECB3",
        transition: "all 0.2s ease",
      }}
    >
      {match.test_sentence}
      {!isDimmed && (
        <sup
          className="ithenticate-source-tag"
          style={{ backgroundColor: tagBg }}
        >
          {sourceIndex}
        </sup>
      )}

      {/* iThenticate-style tooltip */}
      {hovered && !isDimmed && (
        <span className="ithenticate-tooltip">
          1 source found — Click to view
        </span>
      )}
    </span>
  );
}
