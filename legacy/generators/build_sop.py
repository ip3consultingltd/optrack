from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "legacy" / "rebuilt" / "Upcoming_EOI_RFP_ToR_Tracking_Manual.docx"


def set_run_font(run, size=11, bold=False, color="000000"):
    run.font.name = "Arial"
    run._element.rPr.rFonts.set(qn("w:ascii"), "Arial")
    run._element.rPr.rFonts.set(qn("w:hAnsi"), "Arial")
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = RGBColor.from_string(color)


def set_para_spacing(paragraph, before=0, after=8, line=1.15):
    fmt = paragraph.paragraph_format
    fmt.space_before = Pt(before)
    fmt.space_after = Pt(after)
    fmt.line_spacing = line


def add_heading(doc, text, level=1):
    p = doc.add_paragraph()
    set_para_spacing(p, before=20 if level == 1 else 18, after=6)
    run = p.add_run(text)
    set_run_font(run, size=20 if level == 1 else 16, bold=False, color="000000")
    return p


def add_body(doc, text):
    p = doc.add_paragraph()
    set_para_spacing(p)
    run = p.add_run(text)
    set_run_font(run, 11)
    return p


def add_bullet(doc, text):
    p = doc.add_paragraph(style=None)
    p.style = doc.styles["List Bullet"]
    set_para_spacing(p, after=4)
    run = p.add_run(text)
    set_run_font(run, 11)
    return p


def add_number(doc, text):
    p = doc.add_paragraph(style=None)
    p.style = doc.styles["List Number"]
    set_para_spacing(p, after=4)
    run = p.add_run(text)
    set_run_font(run, 11)
    return p


def set_cell_text(cell, text, bold=False):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_para_spacing(p, after=0)
    p.clear()
    run = p.add_run(text)
    set_run_font(run, 10, bold=bold)


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_table_borders(table, color="DADCE0", sz="4"):
    tbl = table._tbl
    tbl_pr = tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        el = borders.find(qn(tag))
        if el is None:
            el = OxmlElement(tag)
            borders.append(el)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), sz)
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)


def add_table(doc, headers, rows, widths):
    table = doc.add_table(rows=1, cols=len(headers))
    table.autofit = False
    for idx, header in enumerate(headers):
        set_cell_text(table.rows[0].cells[idx], header, bold=True)
        set_cell_shading(table.rows[0].cells[idx], "F3F4F6")
    for row in rows:
        cells = table.add_row().cells
        for idx, value in enumerate(row):
            set_cell_text(cells[idx], value)
    for row in table.rows:
        for idx, width in enumerate(widths):
            row.cells[idx].width = Inches(width)
    set_table_borders(table)
    return table


doc = Document()
section = doc.sections[0]
section.top_margin = Inches(1)
section.bottom_margin = Inches(1)
section.left_margin = Inches(1)
section.right_margin = Inches(1)

styles = doc.styles
styles["Normal"].font.name = "Arial"
styles["Normal"]._element.rPr.rFonts.set(qn("w:ascii"), "Arial")
styles["Normal"]._element.rPr.rFonts.set(qn("w:hAnsi"), "Arial")
styles["Normal"].font.size = Pt(11)

title = doc.add_paragraph()
set_para_spacing(title, before=0, after=3)
title_run = title.add_run("Upcoming EoI/RFP/ToR Tracking Manual")
set_run_font(title_run, size=26, bold=False)

subtitle = doc.add_paragraph()
set_para_spacing(subtitle, after=12)
subtitle_run = subtitle.add_run("Operating guide for maintaining the opportunity tracker, source files, deadlines, and daily follow-ups.")
set_run_font(subtitle_run, size=11, color="555555")

add_heading(doc, "Purpose", 1)
add_body(doc, "This manual explains how the team should update the opportunity tracker and prepare submission packages. The Google Sheet or uploaded workbook is the working register; this document is the operating guide.")

add_heading(doc, "Recommended Tool Stack", 1)
add_table(
    doc,
    ["Need", "Recommended Tool", "Use"],
    [
        ["Master register", "Google Sheets", "Opportunity tracker, checklists, dates, CV matrix, source register, dashboard, and daily follow-up log."],
        ["Source files", "Google Drive", "Official ToR, EoI, RFP, REoI, RFQ, addenda, clarifications, proposal drafts, CVs, and legal documents."],
        ["Deadline reminders", "Google Calendar", "Submission deadlines, clarification deadlines, ToR discussions, internal reviews, approvals, and dispatch deadlines."],
        ["Daily follow-up", "Google Chat or WhatsApp", "Short daily prompts pointing the team back to the tracker."],
        ["Management dashboard", "Looker Studio later", "Optional dashboard once the Google Sheet structure is stable."],
    ],
    [1.45, 1.55, 3.5],
)

add_heading(doc, "Rules for Updating the Register", 1)
for item in [
    "Enter only information found in the ToR, EoI, REoI, RFP, RFQ, addendum, contract notice, or official clarification.",
    "Keep the original donor/source deadline and the Bangladesh converted deadline in separate fields.",
    "Attach all source documents in the relevant Google Drive opportunity folder before marking the row as complete.",
    "Mark missing information as Pending Input or Gap. Do not guess deadlines, submission addresses, eligibility, CV requirements, or legal documents.",
    "Do not mark an opportunity as Ready unless the document checklist is complete and the final verification checks are complete.",
    "Every active opportunity must have an internal lead person and a next action.",
]:
    add_number(doc, item)

add_heading(doc, "Daily Operating Process", 1)
add_body(doc, "Each working day, the proposal coordinator or BD lead should update the tracker before sending the daily follow-up message.")
for item in [
    "Check new opportunities and create an Opportunity ID.",
    "Upload donor files into the opportunity Drive folder.",
    "Populate only confirmed information from the source documents.",
    "Update Bangladesh time conversion separately from source time.",
    "Review deadlines due today, tomorrow, and within the next seven days.",
    "Update Go/No-Go status, owner, risk level, gaps, and next actions.",
    "Send the daily follow-up message in the agreed team channel.",
]:
    add_bullet(doc, item)

add_heading(doc, "Weekly Review Process", 1)
for item in [
    "Review opportunities due this week and next 30 days.",
    "Confirm Go/No-Go decisions and partner or expert needs.",
    "Review CV gaps, legal document gaps, and proposal workload by owner.",
    "Update submitted, dropped, awarded, and lost opportunities.",
    "Confirm addenda and clarifications have been reviewed for active bids.",
]:
    add_bullet(doc, item)

add_heading(doc, "Minimum Verification Before Marking Ready", 1)
add_table(
    doc,
    ["Check", "Required Status"],
    [
        ["Source ToR/EoI/RFP attached", "Required"],
        ["Submission deadline verified", "Required"],
        ["Bangladesh time conversion checked", "Required"],
        ["Submission email or hardcopy address verified", "Required"],
        ["Legal documents checklist completed", "Required"],
        ["CV/expert requirements checked", "Required"],
        ["Technical and financial proposal instructions checked", "Required"],
        ["Addenda and clarifications reviewed", "Required"],
        ["Final package reviewed by responsible person", "Required"],
    ],
    [4.7, 1.8],
)

add_heading(doc, "Drive Folder Structure", 1)
add_body(doc, "Create one folder per opportunity under Business Development / Opportunities Register 2026 / 01_Upcoming. Move the opportunity to Submitted, Dropped, Awarded, or Lost when the status changes.")
for item in [
    "01_Source Documents",
    "02_Technical Proposal",
    "03_Financial Proposal",
    "04_CVs",
    "05_Legal Documents",
    "06_Submission Package",
    "07_Clarifications",
]:
    add_bullet(doc, item)

add_heading(doc, "Daily Follow-up Message Format", 1)
add_body(doc, "Use this structure in Google Chat or WhatsApp. The message should summarize action items only and link back to the tracker.")
for item in [
    "Due Today: Opportunity ID, title, deadline in BST, owner.",
    "Due This Week: Opportunity ID, deadline, current status, main gap.",
    "Pending Go/No-Go: opportunities requiring management decision.",
    "Critical Gaps: missing CVs, legal documents, unclear financial instructions, or unconfirmed submission addresses.",
]:
    add_bullet(doc, item)

add_heading(doc, "Roles", 1)
add_table(
    doc,
    ["Role", "Primary Responsibility"],
    [
        ["BD Lead", "Owns the register, opportunity prioritization, and Go/No-Go process."],
        ["Proposal Coordinator", "Updates tracker, deadlines, daily follow-up log, and submission checklist."],
        ["Technical Lead", "Reviews ToR, methodology, team composition, and technical fit."],
        ["Admin / Finance", "Maintains trade license, VAT, TIN, audit report, bank solvency, and financial proposal inputs."],
        ["CV Manager", "Maintains expert matrix, CV availability, and CV update gaps."],
        ["Final Reviewer", "Runs final verification before submission or dispatch."],
    ],
    [1.8, 4.7],
)

add_heading(doc, "Primary Links", 1)
for item in [
    "Primary Sheet: [Insert Google Sheet link]",
    "Main Drive Folder: [Insert Google Drive folder link]",
    "Owner: [Insert responsible person/team]",
]:
    add_bullet(doc, item)

add_heading(doc, "Implementation Note", 1)
add_body(doc, "This structure is suitable for building the tracker, but it is not export-ready for any specific opportunity until actual ToR, RFP, EoI, REoI, RFQ, addendum, or clarification files are attached and each row is populated clause-by-clause from source documents.")

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.parent.mkdir(parents=True, exist_ok=True)
doc.save(OUT)
print(OUT)
