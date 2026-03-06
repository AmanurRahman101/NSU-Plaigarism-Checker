"""
Generate downloadable reports (JSON / PDF) from a PlagiarismReport dict.
"""

import io
import json
from datetime import datetime, timezone

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm, inch
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    HRFlowable,
)

# ── Colour palette for sources (matches the frontend) ──────────
SOURCE_COLORS_HEX = [
    "#e74c3c", "#3498db", "#2ecc71", "#f39c12", "#9b59b6",
    "#1abc9c", "#e67e22", "#34495e", "#c0392b", "#16a085",
]


def _hex_to_color(hex_str: str) -> colors.Color:
    hex_str = hex_str.lstrip("#")
    r, g, b = int(hex_str[0:2], 16), int(hex_str[2:4], 16), int(hex_str[4:6], 16)
    return colors.Color(r / 255, g / 255, b / 255)


def _risk_label(pct: float) -> str:
    if pct >= 50:
        return "High Plagiarism"
    if pct >= 25:
        return "Moderate Plagiarism"
    if pct > 0:
        return "Low Plagiarism"
    return "Clean"


# ─────────────────────────────────────────────────────────────────
# Structured JSON report
# ─────────────────────────────────────────────────────────────────

def build_structured_json(report: dict) -> dict:
    """
    Transform the internal PlagiarismReport dict into the structured
    JSON format requested by the user.
    """
    # Aggregate matched sections & sources
    matched_sections = []
    source_links: dict[str, int] = {}

    for page in report.get("pages", []):
        for match in page.get("matches", []):
            matched_sections.append({
                "text": match["test_sentence"],
                "similarity": match["similarity"],
                "source": match["source_file"],
                "source_page": match["source_page"],
                "label": match["label"],
                "matched_source_text": match["source_text"],
                "ai_explanation": match.get("ai_explanation"),
            })
            source_links[match["source_file"]] = source_links.get(match["source_file"], 0) + 1

    # Build highlighted sentences (just the flagged text with its source index)
    highlighted_text = [
        {
            "sentence": s["text"],
            "similarity": s["similarity"],
            "source": s["source"],
        }
        for s in matched_sections
    ]

    return {
        "document_name": report["document_name"],
        "total_similarity": report["overall_plagiarism_percent"],
        "risk_level": _risk_label(report["overall_plagiarism_percent"]),
        "total_pages": report["total_pages"],
        "total_sentences": report["total_sentences"],
        "total_flagged": report["total_flagged"],
        "total_matched_sources": len(source_links),
        "matched_sections": matched_sections,
        "source_links": [
            {"source": name, "match_count": count}
            for name, count in sorted(source_links.items(), key=lambda x: -x[1])
        ],
        "highlighted_text": highlighted_text,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


# ─────────────────────────────────────────────────────────────────
# PDF report
# ─────────────────────────────────────────────────────────────────

def build_pdf(report: dict) -> bytes:
    """Return an in-memory PDF of the plagiarism report."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
    )

    styles = getSampleStyleSheet()
    # Custom styles
    styles.add(ParagraphStyle(
        "Title2",
        parent=styles["Title"],
        fontSize=18,
        spaceAfter=6,
    ))
    styles.add(ParagraphStyle(
        "SubInfo",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.grey,
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        "SectionHead",
        parent=styles["Heading2"],
        fontSize=13,
        spaceBefore=14,
        spaceAfter=6,
        textColor=colors.HexColor("#1a1a2e"),
    ))
    styles.add(ParagraphStyle(
        "MatchText",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#333333"),
        leftIndent=12,
    ))
    styles.add(ParagraphStyle(
        "SourceLabel",
        parent=styles["Normal"],
        fontSize=8,
        textColor=colors.HexColor("#555555"),
        leftIndent=12,
        spaceBefore=2,
        spaceAfter=8,
    ))

    elements: list = []

    # -- Title --------------------------------------------------------
    elements.append(Paragraph("Plagiarism Report", styles["Title2"]))
    elements.append(Paragraph(
        f"Generated {datetime.now(timezone.utc).strftime('%B %d, %Y at %H:%M UTC')}",
        styles["SubInfo"],
    ))
    elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#ddd")))
    elements.append(Spacer(1, 6))

    # -- Document summary ---------------------------------------------
    elements.append(Paragraph("1. Document Summary", styles["SectionHead"]))

    pct = report["overall_plagiarism_percent"]
    risk = _risk_label(pct)
    risk_color = (
        colors.HexColor("#e74c3c") if pct >= 50
        else colors.HexColor("#f59e0b") if pct >= 25
        else colors.HexColor("#3b82f6") if pct > 0
        else colors.HexColor("#10b981")
    )

    summary_data = [
        ["Document Name", report["document_name"]],
        ["Total Pages", str(report["total_pages"])],
        ["Total Sentences", str(report["total_sentences"])],
        ["Flagged Sentences", str(report["total_flagged"])],
        ["Overall Similarity", f"{pct}%"],
        ["Risk Level", risk],
    ]
    summary_table = Table(summary_data, colWidths=[2 * inch, 4 * inch])
    summary_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("TEXTCOLOR", (1, 4), (1, 4), risk_color),
        ("TEXTCOLOR", (1, 5), (1, 5), risk_color),
        ("FONTNAME", (1, 4), (1, 5), "Helvetica-Bold"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, -1), (-1, -1), 0.5, colors.HexColor("#ddd")),
    ]))
    elements.append(summary_table)
    elements.append(Spacer(1, 4))

    # -- Source references -------------------------------------------
    # Build aggregated source list
    source_map: dict[str, dict] = {}
    for page in report.get("pages", []):
        for match in page.get("matches", []):
            fname = match["source_file"]
            if fname not in source_map:
                source_map[fname] = {"count": 0, "max_sim": 0}
            source_map[fname]["count"] += 1
            source_map[fname]["max_sim"] = max(source_map[fname]["max_sim"], match["similarity"])

    sorted_sources = sorted(source_map.items(), key=lambda x: -x[1]["max_sim"])

    elements.append(Paragraph("2. Source References", styles["SectionHead"]))

    if sorted_sources:
        src_header = [["#", "Source", "Matches", "Max Similarity"]]
        src_rows = []
        for i, (fname, info) in enumerate(sorted_sources):
            src_rows.append([
                str(i + 1),
                fname,
                str(info["count"]),
                f"{info['max_sim']}%",
            ])

        src_table = Table(
            src_header + src_rows,
            colWidths=[0.4 * inch, 3.4 * inch, 0.9 * inch, 1.3 * inch],
        )
        header_bg = colors.HexColor("#f0f4f8")
        src_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), header_bg),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#ddd")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ALIGN", (0, 0), (0, -1), "CENTER"),
            ("ALIGN", (2, 0), (3, -1), "CENTER"),
        ]))
        # Colour-code the source # cell
        for i, (fname, _) in enumerate(sorted_sources):
            clr = _hex_to_color(SOURCE_COLORS_HEX[i % len(SOURCE_COLORS_HEX)])
            src_table.setStyle(TableStyle([
                ("TEXTCOLOR", (0, i + 1), (0, i + 1), clr),
                ("FONTNAME", (0, i + 1), (0, i + 1), "Helvetica-Bold"),
            ]))
        elements.append(src_table)
    else:
        elements.append(Paragraph("No matching sources found.", styles["Normal"]))

    elements.append(Spacer(1, 4))

    # -- Matched sections (highlighted text) --------------------------
    elements.append(Paragraph("3. Matched Sections", styles["SectionHead"]))

    match_num = 0
    for page in report.get("pages", []):
        page_num = page["page"]
        for match in page.get("matches", []):
            match_num += 1
            # Source index (for colour coding)
            src_names = [s[0] for s in sorted_sources]
            src_idx = src_names.index(match["source_file"]) if match["source_file"] in src_names else 0
            src_color = _hex_to_color(SOURCE_COLORS_HEX[src_idx % len(SOURCE_COLORS_HEX)])
            src_color_hex = SOURCE_COLORS_HEX[src_idx % len(SOURCE_COLORS_HEX)]

            # Match header line
            elements.append(Paragraph(
                f'<b>Match {match_num}</b>&nbsp;&nbsp;'
                f'<font color="{src_color_hex}">■</font>&nbsp;'
                f'Source #{src_idx + 1}&nbsp;&nbsp;'
                f'Page {page_num}&nbsp;&nbsp;'
                f'<b>{match["similarity"]}%</b> similarity'
                f'&nbsp;&nbsp;<i>({match["label"].replace("_", " ")})</i>',
                styles["Normal"],
            ))

            # Submitted text (highlighted)
            elements.append(Paragraph(
                f'<font backColor="{src_color_hex}20">'
                f'<i>"{match["test_sentence"]}"</i></font>',
                styles["MatchText"],
            ))

            # Source text
            elements.append(Paragraph(
                f'<b>Source:</b> {match["source_file"]} (p.{match["source_page"]})'
                f'<br/><font color="#555555">"{match["source_text"]}"</font>',
                styles["SourceLabel"],
            ))

            # AI explanation (if present)
            if match.get("ai_explanation"):
                elements.append(Paragraph(
                    f'<font color="#7c3aed"><b>AI Analysis:</b></font> '
                    f'<font color="#555555">{match["ai_explanation"]}</font>',
                    styles["SourceLabel"],
                ))

            elements.append(HRFlowable(
                width="100%", thickness=0.3,
                color=colors.HexColor("#eee"),
                spaceBefore=2, spaceAfter=4,
            ))

    if match_num == 0:
        elements.append(Paragraph(
            "No significant similarities detected. The document appears to be original.",
            styles["Normal"],
        ))

    # -- Conclusion ---------------------------------------------------
    elements.append(Spacer(1, 8))
    elements.append(Paragraph("4. Conclusion", styles["SectionHead"]))
    elements.append(Paragraph(
        f"The overall similarity score is <b>{pct}%</b> with "
        f"<b>{report['total_flagged']}</b> flagged sentences across "
        f"<b>{len(sorted_sources)}</b> sources.",
        styles["Normal"],
    ))
    elements.append(Spacer(1, 4))
    elements.append(Paragraph(
        f'Risk Level: <b><font color="{SOURCE_COLORS_HEX[0] if pct >= 50 else "#f59e0b" if pct >= 25 else "#3b82f6" if pct > 0 else "#10b981"}">'
        f'{risk}</font></b>',
        styles["Normal"],
    ))
    elements.append(Spacer(1, 12))
    elements.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#ccc")))
    elements.append(Paragraph(
        '<font color="#999" size="7">NSU Plagiarism Checker — Automated Report</font>',
        styles["Normal"],
    ))

    doc.build(elements)
    return buf.getvalue()
