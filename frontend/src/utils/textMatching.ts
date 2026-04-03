export function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u201A\u201B\u0060]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip all punctuation and collapse spaces for fuzzy comparison. */
export function toFuzzyKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Map a character position in the fuzzy (punctuation-stripped) string back to
 * the corresponding position in the original lowercased string.
 */
export function mapFuzzyToOrig(original: string, fuzzyPos: number): number {
  let fi = 0;
  for (let oi = 0; oi < original.length; oi++) {
    // Check if this original char survives the fuzzy transform
    const ch = original[oi];
    const survives = /[a-z0-9\s]/.test(ch);
    if (survives) {
      if (fi === fuzzyPos) return oi;
      fi++;
    }
  }
  return original.length;
}

/**
 * Find the start index of `needle` inside `haystack` using multiple
 * strategies so that minor text-extraction differences between PyPDFLoader
 * and PDF.js don't prevent highlighting.
 *
 * Returns the character offset into the ORIGINAL (non-fuzzy) haystack, or -1.
 */
export function fuzzyIndexOf(
  haystackLower: string,
  haystackFuzzy: string,
  needleLower: string,
  needleFuzzy: string,
  cursor: number,
  cursorFuzzy: number,
): { start: number; end: number } | null {
  // Strategy 1: exact match (forward from cursor)
  let idx = haystackLower.indexOf(needleLower, cursor);
  if (idx >= 0) return { start: idx, end: idx + needleLower.length };

  // Strategy 2: exact match (from beginning — cursor may have overshot)
  idx = haystackLower.indexOf(needleLower);
  if (idx >= 0) return { start: idx, end: idx + needleLower.length };

  // Strategy 3: fuzzy match (punctuation-stripped) forward from fuzzy cursor
  if (needleFuzzy.length >= 8) {
    let fIdx = haystackFuzzy.indexOf(needleFuzzy, cursorFuzzy);
    if (fIdx < 0) fIdx = haystackFuzzy.indexOf(needleFuzzy);
    if (fIdx >= 0) {
      // Map fuzzy position back to original haystack position.
      // Walk the original string to find the character that corresponds to fIdx
      // in the fuzzy version.
      const origStart = mapFuzzyToOrig(haystackLower, fIdx);
      const origEnd = mapFuzzyToOrig(haystackLower, fIdx + needleFuzzy.length);
      if (origStart >= 0) return { start: origStart, end: origEnd };
    }
  }

  // Strategy 4: prefix match (first 60% of words)
  if (needleLower.length > 20) {
    const prefixLen = Math.max(15, Math.floor(needleLower.length * 0.6));
    const prefix = needleLower.substring(0, prefixLen);
    idx = haystackLower.indexOf(prefix, cursor);
    if (idx < 0) idx = haystackLower.indexOf(prefix);
    if (idx >= 0) return { start: idx, end: idx + needleLower.length };
  }

  // Strategy 5: suffix match (last 60% of the sentence)
  if (needleLower.length > 20) {
    const suffixStart = Math.floor(needleLower.length * 0.4);
    const suffix = needleLower.substring(suffixStart);
    idx = haystackLower.indexOf(suffix, cursor);
    if (idx < 0) idx = haystackLower.indexOf(suffix);
    if (idx >= 0) {
      const start = idx - suffixStart;
      return { start: Math.max(0, start), end: Math.max(0, start) + needleLower.length };
    }
  }

  // Strategy 6: find a long-enough interior chunk (middle 50%)
  if (needleLower.length > 30) {
    const quarter = Math.floor(needleLower.length * 0.25);
    const middle = needleLower.substring(quarter, needleLower.length - quarter);
    if (middle.length >= 12) {
      idx = haystackLower.indexOf(middle, cursor);
      if (idx < 0) idx = haystackLower.indexOf(middle);
      if (idx >= 0) {
        const start = idx - quarter;
        return { start: Math.max(0, start), end: Math.max(0, start) + needleLower.length };
      }
    }
  }

  return null;
}
