import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = path.resolve(import.meta.dirname,"../..");
const outputDir = path.join(root, "legacy", "rebuilt");
const qaDir = path.join(outputDir, "qa");
const outputPath = path.join(outputDir, "Upcoming_EOI_RFP_ToR_Opportunity_Tracker.xlsx");

await fs.mkdir(outputDir, { recursive: true });
await fs.mkdir(qaDir, { recursive: true });

const wb = Workbook.create();
const theme = {
  header: "#E5E7EB",
  subheader: "#F3F4F6",
  border: "#DADCE0",
  ink: "#111827",
  muted: "#6B7280",
  riskHigh: "#FEE2E2",
  riskMed: "#FEF3C7",
  riskLow: "#DCFCE7",
  ready: "#DCFCE7",
  gap: "#FEE2E2",
  pending: "#FEF3C7",
  submitted: "#DBEAFE",
};

const dropdowns = {
  status: ["Identified", "Under Review", "Go/No-Go Pending", "Preparing", "Submitted", "Dropped", "Awarded", "Lost"],
  documentType: ["EoI", "REoI", "RFP", "ToR", "RFQ", "Addendum", "Clarification", "Contract Notice"],
  sector: ["Health", "Education", "WASH", "Climate", "Agriculture", "Governance", "Research", "M&E", "Gender", "Livelihoods", "Other"],
  timeZone: ["BST", "UTC", "EST", "CET", "GMT", "IST", "Other"],
  discussionMode: ["Online", "Physical", "Hybrid", "Not Mentioned"],
  submissionMode: ["Email", "Portal", "Hardcopy", "Email + Hardcopy", "Courier", "Not Mentioned"],
  financialRequired: ["Yes", "No", "Separate Envelope", "Online Form", "Not Mentioned"],
  technicalRequired: ["Yes", "No", "Not Mentioned"],
  goNoGo: ["Go", "No-Go", "Pending", "Need Partner", "Need Expert"],
  risk: ["Low", "Medium", "High"],
  checklistStatus: ["Not Started", "Drafting", "Under Review", "Ready", "Submitted", "Not Required", "Gap"],
  cvAvailable: ["Yes", "No", "Partial", "Need Updated CV", "Need External Expert"],
  eventType: ["Submission Deadline", "Pre-bid Meeting", "ToR Discussion", "Clarification Deadline", "Addendum Issued", "Internal Review", "Final Approval", "Dispatch Deadline"],
  compliance: ["Met", "Partially Met", "Gap", "Pending Input", "Not Applicable"],
};

function addSheet(name) {
  const ws = wb.worksheets.add(name);
  ws.showGridLines = true;
  return ws;
}

function writeTitle(ws, range, title, subtitle = "") {
  const r = ws.getRange(range);
  r.merge();
  r.values = [[title]];
  r.format = {
    font: { bold: true, color: theme.ink, size: 14 },
    fill: "#FFFFFF",
    wrapText: true,
  };
  if (subtitle) {
    const [start] = range.split(":");
    const row = Number(start.match(/\d+/)[0]) + 1;
    const sub = ws.getRange(`A${row}:H${row}`);
    sub.merge();
    sub.values = [[subtitle]];
    sub.format = { font: { color: theme.muted, size: 10 }, wrapText: true };
  }
}

function setHeader(ws, range) {
  ws.getRange(range).format = {
    fill: theme.header,
    font: { bold: true, color: theme.ink },
    wrapText: true,
    borders: { preset: "all", style: "thin", color: theme.border },
    verticalAlignment: "center",
  };
}

function styleBody(ws, range) {
  ws.getRange(range).format = {
    wrapText: true,
    borders: { preset: "all", style: "thin", color: theme.border },
    verticalAlignment: "top",
  };
}

function applyListValidation(ws, range, values) {
  ws.getRange(range).dataValidation = {
    rule: { type: "list", values },
    prompt: { title: "Select value", message: "Choose one of the approved tracker values." },
  };
}

function safeAddTable(ws, range, name) {
  try {
    const table = ws.tables.add(range, true, name);
    table.showFilterButton = true;
    table.showBandedRows = false;
    return table;
  } catch {
    return null;
  }
}

const trackerHeaders = [
  "Opportunity ID", "Status", "Document Type", "Opportunity Title", "Sector of Work",
  "Donor / Publisher / Bid Authority", "Country / Location", "Submission Date - Local Source Time",
  "Submission Time Zone", "Submission Date & Time - Bangladesh Time", "Submission Date & Time - International Time",
  "ToR / Pre-bid Discussion Date", "ToR Discussion Mode", "ToR Discussion Link / Venue",
  "Question / Clarification Deadline", "Submitted To - Person/Unit", "Submission Mode", "Softcopy Email Address",
  "Hardcopy Address", "Number of Copies", "Key CV / Expert Requirement", "Legal Documents Needed",
  "Housekeeping Documents Needed", "Financial Proposal Required?", "Technical Proposal Required?", "Key Instructions",
  "Eligibility / Conflict Restrictions", "Attachments / Source Files", "Internal Lead Person", "Go/No-Go Decision",
  "Risk Level", "Gaps / Pending Input", "Last Updated", "Notes"
];
const trackerSample = [
  "EOI-2026-001", "Identified", "EoI", "Pending Input - Opportunity Title", "Other",
  "Pending Input", "Pending Input", "Pending Input", "BST", "Pending Input", "Pending Input",
  "Pending Input", "Not Mentioned", "Pending Input", "Pending Input", "Pending Input", "Not Mentioned",
  "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input",
  "Not Mentioned", "Not Mentioned", "Pending Input", "Pending Input", "Insert Drive folder link",
  "Pending Input", "Pending", "Medium", "Source ToR/RFP/EoI files not yet attached.", "2026-06-30", ""
];

const tracker = addSheet("Opportunity Tracker");
writeTitle(tracker, "A1:H1", "Opportunity Tracker", "Master register for EoI, REoI, RFP, ToR, RFQ, addenda, and clarifications.");
tracker.getRangeByIndexes(3, 0, 1, trackerHeaders.length).values = [trackerHeaders];
tracker.getRangeByIndexes(4, 0, 1, trackerSample.length).values = [trackerSample];
setHeader(tracker, "A4:AH4");
styleBody(tracker, "A5:AH205");
safeAddTable(tracker, "A4:AH205", "OpportunityTrackerTable");
tracker.freezePanes.freezeRows(4);
tracker.freezePanes.freezeColumns(1);
applyListValidation(tracker, "B5:B205", dropdowns.status);
applyListValidation(tracker, "C5:C205", dropdowns.documentType);
applyListValidation(tracker, "E5:E205", dropdowns.sector);
applyListValidation(tracker, "I5:I205", dropdowns.timeZone);
applyListValidation(tracker, "M5:M205", dropdowns.discussionMode);
applyListValidation(tracker, "Q5:Q205", dropdowns.submissionMode);
applyListValidation(tracker, "X5:X205", dropdowns.financialRequired);
applyListValidation(tracker, "Y5:Y205", dropdowns.technicalRequired);
applyListValidation(tracker, "AD5:AD205", dropdowns.goNoGo);
applyListValidation(tracker, "AE5:AE205", dropdowns.risk);
tracker.getRange("H5:K205").format.numberFormat = "yyyy-mm-dd h:mm";
tracker.getRange("L5:L205").format.numberFormat = "yyyy-mm-dd h:mm";
tracker.getRange("O5:O205").format.numberFormat = "yyyy-mm-dd h:mm";
tracker.getRange("AG5:AG205").format.numberFormat = "yyyy-mm-dd";

const checklistHeaders = ["Opportunity ID", "Required Document", "Source Clause / Page", "Responsible Person", "Status", "File Link", "Remarks"];
const checklistRows = [
  ["EOI-2026-001", "Cover Letter", "Pending Input", "Pending Input", "Not Started", "Drive Link", ""],
  ["EOI-2026-001", "CV of Team Leader", "Pending Input", "Pending Input", "Not Started", "Drive Link", ""],
  ["EOI-2026-001", "Trade License", "Pending Input", "Admin", "Not Started", "Drive Link", ""],
  ["EOI-2026-001", "VAT Certificate", "Pending Input", "Admin", "Not Started", "Drive Link", ""],
  ["EOI-2026-001", "TIN Certificate", "Pending Input", "Admin", "Not Started", "Drive Link", ""],
  ["EOI-2026-001", "Audit Report", "Pending Input", "Finance", "Not Started", "Drive Link", ""],
];
const checklist = addSheet("Document Checklist");
writeTitle(checklist, "A1:G1", "Document Checklist", "Submission checklist for each opportunity. Add one row per required file or form.");
checklist.getRange("A4:G4").values = [checklistHeaders];
checklist.getRangeByIndexes(4, 0, checklistRows.length, checklistHeaders.length).values = checklistRows;
setHeader(checklist, "A4:G4");
styleBody(checklist, "A5:G205");
safeAddTable(checklist, "A4:G205", "DocumentChecklistTable");
checklist.freezePanes.freezeRows(4);
applyListValidation(checklist, "E5:E205", dropdowns.checklistStatus);

const cvHeaders = ["Opportunity ID", "Expert Role", "Required Qualification", "Required Experience", "Required Skills", "CV Available?", "Proposed Expert", "CV Gap"];
const cvRows = [["EOI-2026-001", "Team Leader", "Pending Input", "Pending Input", "Pending Input", "Need Updated CV", "Pending Input", "Pending Input"]];
const cv = addSheet("Expert CV Matrix");
writeTitle(cv, "A1:H1", "Expert / CV Matrix", "Use before Go/No-Go to identify expert availability and CV gaps.");
cv.getRange("A4:H4").values = [cvHeaders];
cv.getRangeByIndexes(4, 0, cvRows.length, cvHeaders.length).values = cvRows;
setHeader(cv, "A4:H4");
styleBody(cv, "A5:H205");
safeAddTable(cv, "A4:H205", "ExpertCVMatrixTable");
cv.freezePanes.freezeRows(4);
applyListValidation(cv, "F5:F205", dropdowns.cvAvailable);

const datesHeaders = ["Opportunity ID", "Event Type", "Date & Time - Source Time", "Time Zone", "Bangladesh Time", "Reminder Date", "Responsible Person", "Status"];
const datesRows = [
  ["EOI-2026-001", "Submission Deadline", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input"],
  ["EOI-2026-001", "ToR Discussion", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input"],
  ["EOI-2026-001", "Clarification Deadline", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input", "Pending Input"],
];
const dates = addSheet("Key Dates Calendar");
writeTitle(dates, "A1:H1", "Key Dates Calendar", "Track source time, Bangladesh time, reminders, and event ownership.");
dates.getRange("A4:H4").values = [datesHeaders];
dates.getRangeByIndexes(4, 0, datesRows.length, datesHeaders.length).values = datesRows;
setHeader(dates, "A4:H4");
styleBody(dates, "A5:H205");
safeAddTable(dates, "A4:H205", "KeyDatesCalendarTable");
dates.freezePanes.freezeRows(4);
applyListValidation(dates, "B5:B205", dropdowns.eventType);
applyListValidation(dates, "D5:D205", dropdowns.timeZone);
applyListValidation(dates, "H5:H205", dropdowns.checklistStatus);
dates.getRange("C5:F205").format.numberFormat = "yyyy-mm-dd h:mm";

const sourceHeaders = ["Opportunity ID", "Source Document", "Document Type", "Issued By", "Issue Date", "Version", "Google Drive Link", "Notes"];
const sourceRows = [["EOI-2026-001", "Pending Input", "ToR/RFP/EoI", "Pending Input", "Pending Input", "Original/Addendum", "Link", ""]];
const source = addSheet("Source Register");
writeTitle(source, "A1:H1", "Source Register", "Source file index for original documents, addenda, and official clarifications.");
source.getRange("A4:H4").values = [sourceHeaders];
source.getRangeByIndexes(4, 0, sourceRows.length, sourceHeaders.length).values = sourceRows;
setHeader(source, "A4:H4");
styleBody(source, "A5:H205");
safeAddTable(source, "A4:H205", "SourceRegisterTable");
source.freezePanes.freezeRows(4);
applyListValidation(source, "C5:C205", dropdowns.documentType);
source.getRange("E5:E205").format.numberFormat = "yyyy-mm-dd";

const followHeaders = ["Date", "Category", "Opportunity ID", "Title / Topic", "Owner", "Next Action", "Due Date", "Status", "Notes"];
const follow = addSheet("Daily Follow-up Log");
writeTitle(follow, "A1:I1", "Daily Follow-up Log", "Use during daily check-ins; do not replace the master tracker.");
follow.getRange("A4:I4").values = [followHeaders];
follow.getRange("A5:I8").values = [
  ["2026-06-30", "Due Today", "EOI-2026-001", "Pending Input - Opportunity Title", "Pending Input", "Attach source files and complete tracker row", "Pending Input", "Not Started", ""],
  ["2026-06-30", "Due This Week", "", "", "", "", "", "Pending Input", ""],
  ["2026-06-30", "Pending Go/No-Go", "", "", "", "", "", "Pending Input", ""],
  ["2026-06-30", "Critical Gap", "", "", "", "", "", "Gap", ""],
];
setHeader(follow, "A4:I4");
styleBody(follow, "A5:I205");
safeAddTable(follow, "A4:I205", "DailyFollowupLogTable");
follow.freezePanes.freezeRows(4);
applyListValidation(follow, "B5:B205", ["Due Today", "Due This Week", "Pending Go/No-Go", "Critical Gap", "Information Update", "Submitted", "Decision Needed"]);
applyListValidation(follow, "H5:H205", ["Not Started", "Drafting", "Under Review", "Ready", "Submitted", "Pending Input", "Gap"]);
follow.getRange("A5:A205").format.numberFormat = "yyyy-mm-dd";
follow.getRange("G5:G205").format.numberFormat = "yyyy-mm-dd h:mm";

const dash = addSheet("Dashboard");
writeTitle(dash, "A1:H1", "Opportunity Register Dashboard", "Live summary from the tracker. Upload to Google Sheets and refresh formulas after team edits.");
dash.getRange("A4:B12").values = [
  ["Metric", "Value"],
  ["Total opportunities", null],
  ["Preparing", null],
  ["Submitted", null],
  ["Pending Go/No-Go", null],
  ["High risk", null],
  ["With gaps", null],
  ["Awarded", null],
  ["Lost", null],
];
dash.getRange("B5:B12").formulas = [
  ["=COUNTA('Opportunity Tracker'!A5:A205)"],
  ["=COUNTIF('Opportunity Tracker'!B5:B205,\"Preparing\")"],
  ["=COUNTIF('Opportunity Tracker'!B5:B205,\"Submitted\")"],
  ["=COUNTIF('Opportunity Tracker'!AD5:AD205,\"Pending\")"],
  ["=COUNTIF('Opportunity Tracker'!AE5:AE205,\"High\")"],
  ["=COUNTIF('Opportunity Tracker'!AF5:AF205,\"<>\"&\"\")"],
  ["=COUNTIF('Opportunity Tracker'!B5:B205,\"Awarded\")"],
  ["=COUNTIF('Opportunity Tracker'!B5:B205,\"Lost\")"],
];
dash.getRange("D4:F13").values = [
  ["Daily review queue", "How to use", "Owner"],
  ["Due today", "Filter Key Dates Calendar by Bangladesh Time and Reminder Date.", "Proposal Coordinator"],
  ["Due this week", "Review deadlines within the next 7 days.", "BD Lead"],
  ["Pending Go/No-Go", "Filter Go/No-Go Decision = Pending / Need Partner / Need Expert.", "BD Lead"],
  ["Critical gaps", "Review Gaps / Pending Input and checklist rows marked Gap.", "Proposal Coordinator"],
  ["CV gaps", "Review Expert CV Matrix where CV Available is not Yes.", "CV Manager"],
  ["Legal documents", "Review Document Checklist rows assigned to Admin/Finance.", "Admin / Finance"],
  ["Final packages", "Run minimum verification before marking Ready.", "Final Reviewer"],
  ["Submitted", "Archive source and final submission package in Drive.", "BD Lead"],
  ["Award/Loss update", "Update status and notes after donor result.", "BD Lead"],
];
setHeader(dash, "A4:B4");
styleBody(dash, "A5:B12");
setHeader(dash, "D4:F4");
styleBody(dash, "D5:F13");
dash.getRange("A4:B12").format.borders = { preset: "all", style: "thin", color: theme.border };
dash.freezePanes.freezeRows(4);

const lists = addSheet("Dropdown Lists");
writeTitle(lists, "A1:H1", "Dropdown Lists", "Approved values for data validation. Update these lists before changing tracker rules.");
const listEntries = Object.entries(dropdowns);
listEntries.forEach(([key, values], idx) => {
  const col = idx;
  lists.getCell(3, col).values = [[key]];
  lists.getRangeByIndexes(4, col, values.length, 1).values = values.map(v => [v]);
});
setHeader(lists, "A4:M4");
styleBody(lists, "A5:M25");
lists.freezePanes.freezeRows(4);

for (const ws of [tracker, checklist, cv, dates, source, follow, dash, lists]) {
  const used = ws.getUsedRange(true);
  used.format.font = { name: "Arial", size: 10, color: theme.ink };
  try { used.format.autofitColumns(); } catch {}
  try { used.format.autofitRows(); } catch {}
}

const widths = {
  "Opportunity Tracker": [
    18, 20, 16, 32, 18, 28, 20, 24, 18, 26, 26, 24, 18, 32, 24, 28, 20, 26,
    32, 16, 36, 36, 38, 24, 24, 40, 34, 32, 22, 22, 14, 36, 14, 28
  ],
  "Document Checklist": [18, 28, 22, 22, 18, 26, 30],
  "Expert CV Matrix": [18, 22, 30, 30, 30, 22, 24, 30],
  "Key Dates Calendar": [18, 24, 26, 14, 26, 20, 22, 18],
  "Source Register": [18, 28, 18, 24, 16, 18, 30, 30],
  "Daily Follow-up Log": [14, 20, 18, 34, 20, 42, 20, 18, 30],
  "Dashboard": [24, 18, 4, 24, 48, 24],
};
for (const [sheetName, cols] of Object.entries(widths)) {
  const ws = wb.worksheets.getItem(sheetName);
  cols.forEach((width, i) => {
    ws.getRangeByIndexes(0, i, 205, 1).format.columnWidth = width;
  });
}

const statusRange = tracker.getRange("B5:B205");
statusRange.conditionalFormats.add("containsText", { text: "Submitted", format: { fill: theme.submitted } });
statusRange.conditionalFormats.add("containsText", { text: "Preparing", format: { fill: theme.pending } });
statusRange.conditionalFormats.add("containsText", { text: "Awarded", format: { fill: theme.ready } });
statusRange.conditionalFormats.add("containsText", { text: "Lost", format: { fill: "#F3F4F6", font: { color: theme.muted } } });
tracker.getRange("AE5:AE205").conditionalFormats.add("containsText", { text: "High", format: { fill: theme.riskHigh } });
tracker.getRange("AE5:AE205").conditionalFormats.add("containsText", { text: "Medium", format: { fill: theme.riskMed } });
tracker.getRange("AE5:AE205").conditionalFormats.add("containsText", { text: "Low", format: { fill: theme.riskLow } });
checklist.getRange("E5:E205").conditionalFormats.add("containsText", { text: "Ready", format: { fill: theme.ready } });
checklist.getRange("E5:E205").conditionalFormats.add("containsText", { text: "Gap", format: { fill: theme.gap } });
follow.getRange("H5:H205").conditionalFormats.add("containsText", { text: "Gap", format: { fill: theme.gap } });

const inspect = await wb.inspect({
  kind: "sheet,table,formula",
  maxChars: 8000,
  tableMaxRows: 4,
  tableMaxCols: 8,
});
await fs.writeFile(path.join(qaDir, "tracker_inspect.ndjson"), inspect.ndjson, "utf8");

for (const sheetName of ["Dashboard", "Opportunity Tracker", "Document Checklist", "Expert CV Matrix", "Key Dates Calendar", "Source Register", "Daily Follow-up Log", "Dropdown Lists"]) {
  const preview = await wb.render({ sheetName, autoCrop: "all", scale: 1, format: "png" });
  await fs.writeFile(path.join(qaDir, `${sheetName.replaceAll(" ", "_")}.png`), new Uint8Array(await preview.arrayBuffer()));
}

const errors = await wb.inspect({
  kind: "match",
  searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
  options: { useRegex: true, maxResults: 300 },
  maxChars: 3000,
});
await fs.writeFile(path.join(qaDir, "formula_errors.ndjson"), errors.ndjson, "utf8");

const xlsx = await SpreadsheetFile.exportXlsx(wb);
await xlsx.save(outputPath);

console.log(JSON.stringify({ outputPath, qaDir }, null, 2));
