import type { SentenceMatch } from "../../types";

interface Props {
  match: SentenceMatch;
  isActive: boolean;
  onClick: () => void;
}

function highlightClass(label: string): string {
  switch (label) {
    case "DIRECT_COPY":
      return "highlight-critical";
    case "HIGH_SIMILARITY":
      return "highlight-high";
    case "MODERATE_SIMILARITY":
      return "highlight-moderate";
    case "LOW_SIMILARITY":
      return "highlight-low";
    default:
      return "";
  }
}

export default function HighlightedSentence({
  match,
  isActive,
  onClick,
}: Props) {
  return (
    <span
      onClick={onClick}
      title={`${match.similarity}% – ${match.label.replace(/_/g, " ")}`}
      className={`${highlightClass(match.label)} ${isActive ? "highlight-active" : ""} inline`}
    >
      {match.test_sentence}
    </span>
  );
}
