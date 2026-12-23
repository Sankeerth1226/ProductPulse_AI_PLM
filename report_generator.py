"""PDF Statistical Report Generator for ProductPulse AI-PLM.

Uses ReportLab and Matplotlib to generate a publication-quality statistical
report with preprocessing audit, descriptive statistics, correlation heatmap,
regression diagnostics, and Session 3 academic insights.
"""
import io
from datetime import datetime
from typing import Any, Dict, List, Optional

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def _make_corr_chart(corr_report: Dict[str, Any]) -> io.BytesIO:
    cols = corr_report["columns"]
    mat = np.array(corr_report["matrix"], dtype=float)
    fig, ax = plt.subplots(figsize=(6.4, 4.4), dpi=160)
    im = ax.imshow(mat, cmap="coolwarm", vmin=-1, vmax=1)
    ax.set_xticks(range(len(cols)))
    ax.set_yticks(range(len(cols)))
    short_cols = [c[:14] + "…" if len(c) > 15 else c for c in cols]
    ax.set_xticklabels(short_cols, rotation=38, ha="right", fontsize=7.5)
    ax.set_yticklabels(short_cols, fontsize=7.5)
    for i in range(len(cols)):
        for j in range(len(cols)):
            val = mat[i, j]
            txt_color = "white" if abs(val) > 0.55 else "#111827"
            ax.text(j, i, f"{val:.2f}", ha="center", va="center", color=txt_color, fontsize=6.5)
    fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
    ax.set_title(f"{corr_report['method'].title()} Correlation Heatmap", fontsize=10, fontweight="bold", pad=8)
    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png")
    plt.close(fig)
    buf.seek(0)
    return buf


def _make_reg_chart(reg_report: Dict[str, Any]) -> io.BytesIO:
    actual = np.array(reg_report["actual_vs_predicted"]["actual"], dtype=float)
    pred = np.array(reg_report["actual_vs_predicted"]["predicted"], dtype=float)
    fig, ax = plt.subplots(figsize=(6.2, 3.6), dpi=160)
    ax.scatter(actual, pred, color="#2563eb", alpha=0.78, edgecolors="#0f172a", s=34, label="Test Observations")
    lo = min(float(actual.min()), float(pred.min()))
    hi = max(float(actual.max()), float(pred.max()))
    ax.plot([lo, hi], [lo, hi], color="#7c3aed", linestyle="--", linewidth=1.6, label="Ideal Fit (y = x)")
    ax.set_xlabel(f"Actual {reg_report['target_col']}", fontsize=8.5)
    ax.set_ylabel(f"Predicted {reg_report['target_col']}", fontsize=8.5)
    ax.set_title(
        f"{reg_report['model_label']} — R²={reg_report['r2_score']} | RMSE={reg_report['rmse']}",
        fontsize=9.5,
        fontweight="bold",
    )
    ax.grid(True, linestyle=":", alpha=0.5)
    ax.legend(fontsize=8)
    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png")
    plt.close(fig)
    buf.seek(0)
    return buf


def generate_pdf_report(
    filename: str,
    raw_profile: Dict[str, Any],
    current_profile: Dict[str, Any],
    clean_audit: Optional[Dict[str, Any]],
    anomaly_report: Optional[Dict[str, Any]],
    norm_report: Optional[Dict[str, Any]],
    corr_report: Optional[Dict[str, Any]],
    reg_report: Optional[Dict[str, Any]],
    insights: List[Dict[str, str]],
) -> bytes:
    """Build a complete PDF statistical report and return its raw bytes."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=0.65 * inch,
        rightMargin=0.65 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.65 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "TitleCustom",
        parent=styles["Title"],
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "SubCustom",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    h2_style = ParagraphStyle(
        "H2Custom",
        parent=styles["Heading2"],
        fontSize=12.5,
        textColor=colors.HexColor("#1d4ed8"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodyCustom",
        parent=styles["Normal"],
        fontSize=9.2,
        leading=13.5,
        textColor=colors.HexColor("#1e293b"),
        spaceAfter=6,
    )

    story = []
    story.append(Paragraph("ProductPulse — AI-PLM Statistical Insights Report", title_style))
    story.append(
        Paragraph(
            f"Academic Project: AI-Generated Product Life Cycle Management (Session 3) | "
            f"Dataset: <b>{filename}</b> | Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}",
            subtitle_style,
        )
    )

    # 1. Executive Data Health & Preprocessing Audit
    story.append(Paragraph("1. Dataset Health & Preprocessing Audit", h2_style))
    audit_rows = [
        ["Metric", "Raw Dataset", "Current Processed Dataset"],
        ["Total Rows", str(raw_profile["rows"]), str(current_profile["rows"])],
        ["Total Columns", str(raw_profile["columns"]), str(current_profile["columns"])],
        ["Missing Cells", str(raw_profile["missing_total"]), str(current_profile["missing_total"])],
        ["Duplicate Rows", str(raw_profile["duplicate_rows"]), str(current_profile["duplicate_rows"])],
        ["Data Health Score", f"{raw_profile['health_score']}%", f"{current_profile['health_score']}%"],
    ]
    if clean_audit:
        audit_rows.append(["Imputation Strategy", "—", f"Numeric: {clean_audit['missing_strategy']} | Cat: {clean_audit['categorical_strategy']}"])
    if anomaly_report:
        audit_rows.append(["Anomalies Detected", "—", f"{anomaly_report['anomalies_found']} ({anomaly_report['anomaly_pct']}%) via {anomaly_report['method'].upper()}"])
    if norm_report:
        audit_rows.append(["Normalization", "—", norm_report["method_label"]])

    t_audit = Table(audit_rows, colWidths=[2.0 * inch, 1.8 * inch, 3.0 * inch])
    t_audit.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(t_audit)
    story.append(Spacer(1, 10))

    # 2. Descriptive Statistics
    story.append(Paragraph("2. Descriptive Statistical Summary", h2_style))
    stat_rows = [["Variable", "Mean", "Median", "Std Dev", "Min", "Max", "Skew"]]
    for s in current_profile.get("numeric_summary", [])[:12]:
        stat_rows.append([
            s["column"][:22],
            str(s["mean"]),
            str(s["median"]),
            str(s["std"]),
            str(s["min"]),
            str(s["max"]),
            str(s["skewness"]),
        ])
    t_stats = Table(stat_rows, colWidths=[1.7 * inch, 0.85 * inch, 0.85 * inch, 0.85 * inch, 0.85 * inch, 0.85 * inch, 0.85 * inch])
    t_stats.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e3a8a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("ALIGN", (1, 1), (-1, -1), "RIGHT"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
                ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#cbd5e1")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(t_stats)
    story.append(Spacer(1, 10))

    # 3. Correlation Analysis
    if corr_report:
        story.append(Paragraph(f"3. Correlation Analysis ({corr_report['method'].title()})", h2_style))
        corr_img_buf = _make_corr_chart(corr_report)
        story.append(Image(corr_img_buf, width=5.9 * inch, height=4.0 * inch))
        story.append(Spacer(1, 6))
        pair_rows = [["Feature A", "Feature B", "r", "p-value", "Strength"]]
        for p in corr_report.get("top_pairs", [])[:6]:
            pair_rows.append([p["feature_a"], p["feature_b"], str(p["correlation"]), str(p["p_value"]), p["strength"]])
        t_corr = Table(pair_rows, colWidths=[1.8 * inch, 1.8 * inch, 0.9 * inch, 1.0 * inch, 1.3 * inch])
        t_corr.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#312e81")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
                    ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#cbd5e1")),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        story.append(t_corr)
        story.append(Spacer(1, 10))

    # 4. Regression Analysis
    if reg_report:
        story.append(Paragraph(f"4. Predictive Regression Analysis ({reg_report['model_label']})", h2_style))
        story.append(
            Paragraph(
                f"<b>Target:</b> {reg_report['target_col']} &nbsp;|&nbsp; "
                f"<b>Test R²:</b> {reg_report['r2_score']} &nbsp;|&nbsp; "
                f"<b>Adjusted R²:</b> {reg_report['adj_r2_score']} &nbsp;|&nbsp; "
                f"<b>RMSE:</b> {reg_report['rmse']} &nbsp;|&nbsp; "
                f"<b>MAE:</b> {reg_report['mae']}",
                body_style,
            )
        )
        story.append(Paragraph(f"<b>Model Formula:</b> {reg_report['equation']}", body_style))
        reg_img_buf = _make_reg_chart(reg_report)
        story.append(Image(reg_img_buf, width=5.8 * inch, height=3.35 * inch))
        story.append(Spacer(1, 8))

    # 5. Session 3 Academic Insights
    story.append(Paragraph("5. AI-PLM Session 3: Higher Order Thinking Insights", h2_style))
    for item in insights:
        story.append(Paragraph(f"<b>{item['question']}</b>", body_style))
        story.append(Paragraph(item["answer"], body_style))

    doc.build(story)
    return buf.getvalue()
