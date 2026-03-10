import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import type { TextItem } from "pdfjs-dist/types/src/display/api";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PageResult } from "../types";

// Ensure worker is configured
GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace("#", "");
  const norm =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  return {
    r: parseInt(norm.slice(0, 2), 16) / 255,
    g: parseInt(norm.slice(2, 4), 16) / 255,
    b: parseInt(norm.slice(4, 6), 16) / 255,
  };
}

function normalizeText(text: string): string {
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

interface TextSegment {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Annotate a PDF with highlight rectangles and source-number badges
 * for every plagiarism match.  Returns the modified PDF bytes.
 */
export async function annotatePdf(
  pdfBytes: ArrayBuffer,
  pages: PageResult[],
): Promise<Uint8Array> {
  // ── 1. Load PDF in both libraries ──────────────────────────────
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const pdfjsDoc = await getDocument({ data: new Uint8Array(pdfBytes) }).promise;

  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // ── 2. Process each page that has matches ──────────────────────
  for (const pageResult of pages) {
    if (pageResult.matches.length === 0) continue;

    const pageIndex = pageResult.page - 1; // 0-based
    if (pageIndex < 0 || pageIndex >= pdfDoc.getPageCount()) continue;

    const pdfPage = pdfDoc.getPage(pageIndex);

    // ── 2a. Extract text items with positions via pdfjs ──────────
    const pdfjsPage = await pdfjsDoc.getPage(pageResult.page);
    const textContent = await pdfjsPage.getTextContent();

    const segments: TextSegment[] = [];
    for (const item of textContent.items) {
      if (!("str" in item)) continue;
      const ti = item as TextItem;
      if (!ti.str) continue;

      // pdfjs transform: [scaleX, skewX, skewY, scaleY, tx, ty]
      const tx = ti.transform[4];
      const ty = ti.transform[5];
      const h = Math.abs(ti.transform[3]) || ti.height;
      const w = ti.width;

      // pdfjs uses bottom-left origin, same as PDF coords,
      // but viewport may flip. We work in raw PDF coords here.
      segments.push({ text: ti.str, x: tx, y: ty, width: w, height: h });
    }

    // Build a concatenated normalised string so we can locate match
    // sentences the same way the viewer does.
    let concatenated = "";
    const segMap: Array<{ start: number; end: number; seg: TextSegment }> = [];
    for (const seg of segments) {
      const norm = normalizeText(seg.text);
      if (!norm) {
        segMap.push({ start: concatenated.length, end: concatenated.length, seg });
        continue;
      }
      if (concatenated.length > 0) {
        concatenated += " "; // space separator between text items
      }
      const start = concatenated.length;
      concatenated += norm;
      segMap.push({ start, end: concatenated.length, seg });
    }

    const concatenatedLower = concatenated.toLowerCase();
    let searchCursor = 0;

    // ── 2b. For each match, find the text items & draw highlights ─
    for (const match of pageResult.matches) {
      const target = normalizeText(match.test_sentence);
      if (!target) continue;

      const targetLower = target.toLowerCase();
      let matchStart = concatenatedLower.indexOf(targetLower, searchCursor);
      if (matchStart < 0) matchStart = concatenatedLower.indexOf(targetLower);

      // Fallback: try matching a substantial prefix when full match fails
      if (matchStart < 0 && targetLower.length > 20) {
        const prefixLen = Math.max(20, Math.floor(targetLower.length * 0.75));
        const prefix = targetLower.substring(0, prefixLen);
        matchStart = concatenatedLower.indexOf(prefix, searchCursor);
        if (matchStart < 0) matchStart = concatenatedLower.indexOf(prefix);
      }
      if (matchStart < 0) continue;

      const matchEnd = matchStart + targetLower.length;
      searchCursor = matchEnd;

      const overlapping = segMap.filter(
        (s) => s.end > matchStart && s.start < matchEnd,
      );
      if (!overlapping.length) continue;

      const { r, g, b } = hexToRgb(match.source_color);

      // Draw a semi-transparent highlight behind each overlapping text item
      for (const { seg } of overlapping) {
        pdfPage.drawRectangle({
          x: seg.x,
          y: seg.y - 1,
          width: seg.width,
          height: seg.height + 2,
          color: rgb(r, g, b),
          opacity: 0.28,
        });
      }

      // Draw source-number badge at the start of the first segment
      const first = overlapping[0].seg;
      const badgeSize = 12;
      const badgeX = first.x - badgeSize - 2;
      const badgeY = first.y - 1;

      pdfPage.drawRectangle({
        x: badgeX,
        y: badgeY,
        width: badgeSize,
        height: badgeSize,
        color: rgb(r, g, b),
        opacity: 1,
        borderWidth: 0,
      });

      const label = String(match.source_number);
      const labelW = font.widthOfTextAtSize(label, 8);
      pdfPage.drawText(label, {
        x: badgeX + (badgeSize - labelW) / 2,
        y: badgeY + 2.5,
        size: 8,
        font,
        color: rgb(1, 1, 1),
      });
    }

    pdfjsPage.cleanup();
  }

  pdfjsDoc.destroy();
  return pdfDoc.save();
}
