from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.schemas import AnalysisReport


BADGE_COLORS = {
    "SUPPORTED": colors.HexColor("#047857"),
    "CONTRADICTED": colors.HexColor("#BE123C"),
    "PARTIALLY_SUPPORTED": colors.HexColor("#B45309"),
    "UNVERIFIED": colors.HexColor("#475569"),
    "NOT_FACTUAL": colors.HexColor("#64748B"),
}


def generate_pdf_report(report: AnalysisReport) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"VERITY Report - {report.title}",
        author="VERITY News Verification Platform",
    )

    styles = getSampleStyleSheet()
    brand_style = ParagraphStyle(
        "VerityBrand",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=2,
    )
    tagline_style = ParagraphStyle(
        "VerityTagline",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#2563EB"),
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "VerityH2",
        parent=styles["Heading2"],
        fontSize=13,
        textColor=colors.HexColor("#1E3A8A"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "VerityBody",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#1E293B"),
    )
    meta_style = ParagraphStyle(
        "VerityMeta",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#475569"),
    )

    elements = [
        Paragraph("VERITY — Evidence-Based News Verification Report", brand_style),
        Paragraph("Don't just read the news. Verify it.", tagline_style),
    ]

    meta_lines = [
        f"<b>Analysis ID:</b> {escape(report.analysis_id)} &nbsp;&nbsp;|&nbsp;&nbsp; "
        f"<b>Input Type:</b> {escape(report.input_type.upper())} &nbsp;&nbsp;|&nbsp;&nbsp; "
        f"<b>Generated:</b> {escape(report.created_at[:19].replace('T', ' '))} UTC",
        f"<b>Title / Subject:</b> {escape(report.title)}",
    ]
    if report.source_url:
        safe_url = escape(report.source_url)
        meta_lines.append(f'<b>Source URL:</b> <link href="{safe_url}">{safe_url}</link>')

    for line in meta_lines:
        elements.append(Paragraph(line, meta_style))
    elements.append(Spacer(1, 8))

    elements.append(Paragraph("Overall Verification Assessment", h2_style))
    elements.append(
        Paragraph(
            f"<b>Verdict:</b> {escape(report.overall_verdict.replace('_', ' '))}",
            body_style,
        )
    )
    elements.append(Spacer(1, 4))
    elements.append(Paragraph(escape(report.overall_assessment), body_style))
    elements.append(Spacer(1, 8))

    if report.image_analysis:
        ia = report.image_analysis
        elements.append(Paragraph("Visual & AI Manipulation Analysis", h2_style))
        elements.append(
            Paragraph(
                f"<b>Image Classification:</b> {escape(ia.image_classification.replace('_', ' ').title())} "
                f"&nbsp;&nbsp;|&nbsp;&nbsp; <b>Strategy:</b> {escape(ia.analysis_strategy.replace('_', ' '))} "
                f"&nbsp;&nbsp;|&nbsp;&nbsp; <b>AI / Manipulation Likelihood:</b> {ia.ai_manipulation_likelihood}%",
                body_style,
            )
        )
        elements.append(Spacer(1, 3))
        elements.append(Paragraph(f"<b>Visual Scene Summary:</b> {escape(ia.visual_summary)}", meta_style))
        elements.append(Paragraph(f"<b>Forensic Explanation:</b> {escape(ia.forensic_explanation)}", meta_style))
        if ia.forensic_indicators:
            indicators_html = "<br/>".join(f"• {escape(ind)}" for ind in ia.forensic_indicators)
            elements.append(Paragraph(f"<b>Observed Indicators:</b><br/>{indicators_html}", meta_style))
        elements.append(Paragraph(f"<i>{escape(ia.uncertainty_note)}</i>", meta_style))
        elements.append(Spacer(1, 8))

    s = report.stats
    table_data = [
        ["Metric", "Count", "Factual %"],
        ["Total Factual Claims Analyzed", str(s.total_factual_claims), "100%"],
        ["Supporting Evidence", str(s.supported_count), f"{s.supported_percentage}%"],
        ["Contradicting Evidence", str(s.contradicted_count), f"{s.contradicted_percentage}%"],
        ["Partially Supported / Misleading", str(s.partially_supported_count), f"{s.partially_supported_percentage}%"],
        ["Unverified", str(s.unverified_count), f"{s.unverified_percentage}%"],
        ["Non-Factual Statements (Excluded from %)", str(s.not_factual_count), "N/A"],
    ]
    stats_table = Table(table_data, colWidths=[95 * mm, 35 * mm, 40 * mm])
    stats_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A8A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(stats_table)
    elements.append(Spacer(1, 10))

    elements.append(Paragraph("Claim-by-Claim Analysis & Retrieved Evidence", h2_style))
    for idx, claim in enumerate(report.claims, start=1):
        badge_hex = BADGE_COLORS.get(claim.classification, colors.HexColor("#475569")).hexval()
        elements.append(
            Paragraph(
                f"<b>Claim {idx}</b> — <font color='#{badge_hex[2:]}'><b>[{escape(claim.classification)}]</b></font>",
                body_style,
            )
        )
        elements.append(Paragraph(f"<b>Original Text / Claim:</b> \"{escape(claim.original_sentence)}\"", meta_style))
        elements.append(Paragraph(f"<b>AI Interpretation:</b> {escape(claim.explanation)}", body_style))

        if claim.evidence:
            elements.append(Paragraph("<b>Retrieved External Evidence:</b>", meta_style))
            for ev in claim.evidence:
                date_str = f" ({escape(ev.published_date)})" if ev.published_date else ""
                rating_str = f" [Rating: {escape(ev.fact_check_rating)}]" if ev.fact_check_rating else ""
                safe_ev_url = escape(ev.url)
                elements.append(
                    Paragraph(
                        f"• <b>{escape(ev.source_name)}</b>{date_str}{rating_str}: {escape(ev.title)}<br/>"
                        f'<font color="#2563EB"><link href="{safe_ev_url}">{safe_ev_url}</link></font>',
                        meta_style,
                    )
                )
        else:
            elements.append(Paragraph("<i>No matching external evidence records retrieved.</i>", meta_style))
        elements.append(Spacer(1, 7))

    elements.append(Paragraph("Analyzed Content", h2_style))
    content_snippet = report.original_content[:4000] + (
        "\n\n[Content truncated in PDF preview]" if len(report.original_content) > 4000 else ""
    )
    elements.append(Paragraph(escape(content_snippet).replace("\n", "<br/>"), meta_style))
    elements.append(Spacer(1, 10))

    elements.append(
        Paragraph(
            "<i>Disclaimer: VERITY distinguishes retrieved external evidence (Google Fact Check Tools API & GDELT DOC API) "
            "from AI interpretation (Google Gemini). An UNVERIFIED classification indicates insufficient retrieved evidence, "
            "and visual AI/manipulation likelihood is probabilistic rather than conclusive proof.</i>",
            meta_style,
        )
    )

    doc.build(elements)
    return buffer.getvalue()