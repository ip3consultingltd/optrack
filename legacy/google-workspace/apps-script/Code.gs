/**
 * IP3 Opportunity Console
 * Bound Google Sheets Apps Script for the Opportunity Tracker workbook.
 *
 * Install: Extensions -> Apps Script, paste this file plus Sidebar.html,
 * then reload the spreadsheet and use Opportunity Manager -> Initial Setup.
 */

const OC = {
  version: "1.0.0",
  timeZone: "Asia/Dhaka",
  headerRow: 4,
  firstDataRow: 5,
  sheets: {
    tracker: "Opportunity Tracker",
    checklist: "Document Checklist",
    experts: "Expert CV Matrix",
    dates: "Key Dates Calendar",
    sources: "Source Register",
    followup: "Daily Follow-up Log",
    dashboard: "Dashboard",
    dropdowns: "Dropdown Lists",
    config: "Console Config",
    logs: "Console Logs",
    readiness: "Readiness Checks",
    summaries: "Submission Summaries",
    aiQueue: "AI Extraction Queue"
  },
  statuses: ["Identified", "Under Review", "Go/No-Go Pending", "Preparing", "Submitted", "Dropped", "Awarded", "Lost"],
  documentTypes: ["EoI", "REoI", "RFP", "ToR", "RFQ", "Addendum", "Clarification", "Contract Notice"],
  sectors: ["Health", "Education", "WASH", "Climate", "Agriculture", "Governance", "Research", "M&E", "Gender", "Livelihoods", "Other"],
  timeZones: ["BST", "UTC", "EST", "CET", "GMT", "IST", "Other"],
  submissionModes: ["Email", "Portal", "Hardcopy", "Email + Hardcopy", "Courier", "Not Mentioned"],
  goNoGo: ["Go", "No-Go", "Pending", "Need Partner", "Need Expert"],
  risks: ["Low", "Medium", "High"],
  checklistStatuses: ["Not Started", "Drafting", "Under Review", "Ready", "Submitted", "Not Required", "Gap"],
  cvAvailable: ["Yes", "No", "Partial", "Need Updated CV", "Need External Expert"],
  eventTypes: ["Submission Deadline", "Pre-bid Meeting", "ToR Discussion", "Clarification Deadline", "Addendum Issued", "Internal Review", "Final Approval", "Dispatch Deadline"],
  opportunitySubfolders: [
    "01_Source Documents",
    "02_Technical Proposal",
    "03_Financial Proposal",
    "04_CVs",
    "05_Legal Documents",
    "06_Submission Package",
    "07_Clarifications"
  ]
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Opportunity Manager")
    .addItem("Open Opportunity Console", "showOpportunityConsole")
    .addSeparator()
    .addItem("Initial Setup / Create Forms", "initialSetup")
    .addSeparator()
    .addItem("Add New Opportunity", "showAddOpportunity")
    .addItem("Generate Opportunity ID", "generateOpportunityId")
    .addItem("Create Drive Folder", "createDriveFolder")
    .addItem("Create Checklist", "createChecklist")
    .addItem("Create Calendar Reminders", "createCalendarReminders")
    .addItem("Update Status", "updateStatus")
    .addSeparator()
    .addItem("Generate Daily Follow-up Message", "generateDailyFollowUpMessage")
    .addItem("Run Readiness Check", "runReadinessCheck")
    .addItem("Export Submission Summary", "exportSubmissionSummary")
    .addToUi();
}

function showOpportunityConsole() {
  showConsoleSidebar_("home");
}

function showAddOpportunity() {
  showConsoleSidebar_("add");
}

function showConsoleSidebar_(mode) {
  const template = HtmlService.createTemplateFromFile("Sidebar");
  template.mode = mode || "home";
  const html = template.evaluate().setTitle("Opportunity Console").setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

function initialSetup() {
  try {
    ensureSetup_();
    const forms = setupOpportunityForms_();
    SpreadsheetApp.getUi().alert(
      "Opportunity Console setup complete.\n\n" +
      "Created/verified setup tabs, Google Forms, and form-submit triggers.\n\n" +
      forms.map(f => `${f.name}: ${f.editUrl}`).join("\n")
    );
  } catch (err) {
    SpreadsheetApp.getUi().alert(`Setup failed: ${err.message}`);
    throw err;
  }
}

function generateOpportunityId() {
  const result = generateOpportunityIdForSelected_();
  SpreadsheetApp.getUi().alert(`Opportunity ID: ${result.id}\nRow: ${result.row}`);
}

function createDriveFolder() {
  const opp = getSelectedOpportunity_();
  const result = createDriveFolderForOpportunity_(opp.id);
  SpreadsheetApp.getUi().alert(`Drive folder ready:\n${result.url}`);
}

function createChecklist() {
  const opp = getSelectedOpportunity_();
  const result = createChecklistForOpportunity_(opp.id);
  SpreadsheetApp.getUi().alert(`${result.added} checklist rows added for ${opp.id}.`);
}

function createCalendarReminders() {
  const opp = getSelectedOpportunity_();
  const result = createCalendarRemindersForOpportunity_(opp.id);
  SpreadsheetApp.getUi().alert(`${result.created} calendar event(s) created for ${opp.id}.\n${result.skipped} duplicate/blank event(s) skipped.`);
}

function updateStatus() {
  const opp = getSelectedOpportunity_();
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt(
    "Update Status",
    `Opportunity: ${opp.id}\nAllowed: ${OC.statuses.join(", ")}\n\nEnter new status:`,
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;
  const status = response.getResponseText().trim();
  if (OC.statuses.indexOf(status) === -1) {
    ui.alert(`Invalid status. Use one of:\n${OC.statuses.join(", ")}`);
    return;
  }
  updateStatusForOpportunity_(opp.id, status, "Updated from Opportunity Manager menu.");
  ui.alert(`${opp.id} status updated to ${status}.`);
}

function generateDailyFollowUpMessage() {
  const message = buildDailyFollowUpMessage_();
  showTextDialog_("Daily Follow-up Message", message);
}

function runReadinessCheck() {
  const opp = getSelectedOpportunity_();
  const result = runReadinessCheckForOpportunity_(opp.id);
  showTextDialog_("Readiness Check", formatReadinessResult_(result));
}

function exportSubmissionSummary() {
  const opp = getSelectedOpportunity_();
  const result = exportSubmissionSummaryForOpportunity_(opp.id);
  SpreadsheetApp.getUi().alert(`Submission summary created:\n${result.url}`);
}

function getConsoleState(mode) {
  ensureSetup_();
  let active = null;
  try {
    active = getSelectedOpportunity_();
  } catch (err) {
    active = null;
  }
  return {
    mode: mode || "home",
    version: OC.version,
    active,
    opportunities: getOpportunityList_(),
    dropdowns: {
      statuses: OC.statuses,
      documentTypes: OC.documentTypes,
      sectors: OC.sectors,
      timeZones: OC.timeZones,
      submissionModes: OC.submissionModes,
      goNoGo: OC.goNoGo,
      risks: OC.risks,
      checklistStatuses: OC.checklistStatuses
    },
    config: readConfig_()
  };
}

function sidebarCreateOpportunity(payload) {
  const result = createOpportunity_(payload || {}, { createFolder: true, createChecklist: true, createDates: true });
  return result;
}

function sidebarGenerateId(opportunityId) {
  if (opportunityId) {
    const row = findOpportunityRow_(opportunityId);
    return generateOpportunityIdForRow_(row, false);
  }
  return generateOpportunityIdForSelected_();
}

function sidebarCreateFolder(opportunityId) {
  return createDriveFolderForOpportunity_(opportunityId || getSelectedOpportunity_().id);
}

function sidebarCreateChecklist(opportunityId) {
  return createChecklistForOpportunity_(opportunityId || getSelectedOpportunity_().id);
}

function sidebarCreateCalendar(opportunityId) {
  return createCalendarRemindersForOpportunity_(opportunityId || getSelectedOpportunity_().id);
}

function sidebarUpdateStatus(payload) {
  return updateStatusForOpportunity_(payload.opportunityId, payload.status, payload.notes || "");
}

function sidebarDailyMessage() {
  return buildDailyFollowUpMessage_();
}

function sidebarReadiness(opportunityId) {
  return runReadinessCheckForOpportunity_(opportunityId || getSelectedOpportunity_().id);
}

function sidebarExportSummary(opportunityId) {
  return exportSubmissionSummaryForOpportunity_(opportunityId || getSelectedOpportunity_().id);
}

function sidebarSetupForms() {
  ensureSetup_();
  return setupOpportunityForms_();
}

function ensureSetup_() {
  ensureSupportSheet_(OC.sheets.config, ["Setting", "Value", "Notes"], [
    ["UPCOMING_FOLDER_ID", "", "Optional. Paste the Google Drive folder ID for 01_Upcoming. If blank, the script creates Business Development / Opportunities Register 2026 / 01_Upcoming."],
    ["CALENDAR_ID", "", "Optional. Calendar ID for deadline events. If blank, the default calendar is used."],
    ["TEAM_MEMBERS", "", "Optional comma-separated names for owner dropdown guidance."],
    ["DEFAULT_LEAD", "", "Optional default internal lead."],
    ["NEW_OPPORTUNITY_FORM_ID", "", "Created by Initial Setup."],
    ["DOCUMENT_CHECKLIST_FORM_ID", "", "Created by Initial Setup."],
    ["EXPERT_CV_FORM_ID", "", "Created by Initial Setup."],
    ["DAILY_FOLLOWUP_FORM_ID", "", "Created by Initial Setup."]
  ]);
  ensureSupportSheet_(OC.sheets.logs, ["Timestamp", "Level", "Action", "Opportunity ID", "Message", "User"], []);
  ensureSupportSheet_(OC.sheets.readiness, ["Timestamp", "Opportunity ID", "Opportunity Title", "Overall Status", "Passed", "Gaps", "Warnings", "Details"], []);
  ensureSupportSheet_(OC.sheets.summaries, ["Timestamp", "Opportunity ID", "Summary Document URL", "Overall Status", "Generated By", "Notes"], []);
  ensureSupportSheet_(OC.sheets.aiQueue, ["Timestamp", "Source File Link", "Extracted Opportunity Title", "Donor", "Deadline Source Time", "Bangladesh Deadline", "Extraction JSON", "Review Status", "Notes"], []);
}

function ensureSupportSheet_(name, headers, seedRows) {
  const ss = SpreadsheetApp.getActive();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  const existing = sheet.getRange(1, 1, 1, headers.length).getValues()[0].map(String);
  const needsHeaders = existing.join("").trim() === "" || existing[0] !== headers[0];
  if (needsHeaders) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold").setBackground("#E5E7EB");
    sheet.setFrozenRows(1);
    if (seedRows && seedRows.length) sheet.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

function getSheet_(name) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) throw new Error(`Missing sheet/tab: ${name}`);
  return sheet;
}

function getHeaderRow_(sheetName) {
  return [
    OC.sheets.tracker,
    OC.sheets.checklist,
    OC.sheets.experts,
    OC.sheets.dates,
    OC.sheets.sources,
    OC.sheets.followup
  ].indexOf(sheetName) >= 0 ? OC.headerRow : 1;
}

function getHeaderMap_(sheet) {
  const headerRow = getHeaderRow_(sheet.getName());
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(headerRow, 1, 1, lastColumn).getValues()[0];
  const map = {};
  headers.forEach((h, i) => {
    if (String(h).trim()) map[String(h).trim()] = i + 1;
  });
  return map;
}

function getRowsAsObjects_(sheetName) {
  const sheet = getSheet_(sheetName);
  const headerRow = getHeaderRow_(sheetName);
  const startRow = headerRow + 1;
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  if (lastRow < startRow) return [];
  const headers = sheet.getRange(headerRow, 1, 1, lastColumn).getValues()[0].map(h => String(h).trim());
  const values = sheet.getRange(startRow, 1, lastRow - headerRow, lastColumn).getValues();
  return values.map((row, idx) => {
    const obj = { _row: startRow + idx };
    headers.forEach((h, i) => {
      if (h) obj[h] = row[i];
    });
    return obj;
  });
}

function getOpportunityList_() {
  return getRowsAsObjects_(OC.sheets.tracker)
    .filter(r => valueText_(r["Opportunity ID"]))
    .map(r => ({
      id: valueText_(r["Opportunity ID"]),
      title: valueText_(r["Opportunity Title"]),
      status: valueText_(r["Status"]),
      row: r._row
    }));
}

function getSelectedOpportunity_() {
  const sheet = SpreadsheetApp.getActiveSheet();
  if (sheet.getName() !== OC.sheets.tracker) {
    throw new Error(`Select a data row in "${OC.sheets.tracker}" first.`);
  }
  const row = sheet.getActiveRange().getRow();
  if (row < OC.firstDataRow) throw new Error("Select an opportunity data row first.");
  const values = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];
  const headers = sheet.getRange(OC.headerRow, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
  const obj = { row };
  headers.forEach((h, i) => {
    if (h) obj[h] = values[i];
  });
  const id = valueText_(obj["Opportunity ID"]);
  if (!id) throw new Error("Selected row does not have an Opportunity ID. Run Generate Opportunity ID first.");
  return {
    id,
    title: valueText_(obj["Opportunity Title"]),
    status: valueText_(obj["Status"]),
    row,
    data: obj
  };
}

function findOpportunityRow_(opportunityId) {
  const id = valueText_(opportunityId);
  if (!id) throw new Error("Opportunity ID is required.");
  const sheet = getSheet_(OC.sheets.tracker);
  const map = getHeaderMap_(sheet);
  const idCol = map["Opportunity ID"];
  if (!idCol) throw new Error("Opportunity ID column not found.");
  const lastRow = sheet.getLastRow();
  if (lastRow < OC.firstDataRow) throw new Error(`Opportunity not found: ${id}`);
  const ids = sheet.getRange(OC.firstDataRow, idCol, lastRow - OC.firstDataRow + 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (valueText_(ids[i][0]) === id) return OC.firstDataRow + i;
  }
  throw new Error(`Opportunity not found: ${id}`);
}

function getOpportunityById_(opportunityId) {
  const row = findOpportunityRow_(opportunityId);
  const sheet = getSheet_(OC.sheets.tracker);
  const headers = sheet.getRange(OC.headerRow, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
  const values = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];
  const obj = { _row: row };
  headers.forEach((h, i) => {
    if (h) obj[h] = values[i];
  });
  return obj;
}

function createOpportunity_(payload, options) {
  ensureSetup_();
  const sheet = getSheet_(OC.sheets.tracker);
  const map = getHeaderMap_(sheet);
  const id = nextOpportunityId_(payload.documentType || payload["Document Type"] || "EoI");
  const row = Math.max(sheet.getLastRow() + 1, OC.firstDataRow);
  const rowValues = new Array(sheet.getLastColumn()).fill("");
  const write = (header, value) => {
    if (map[header]) rowValues[map[header] - 1] = value;
  };
  write("Opportunity ID", id);
  write("Status", "Identified");
  write("Document Type", payload.documentType || payload["Document Type"] || "EoI");
  write("Opportunity Title", payload.title || payload["Opportunity Title"] || "Pending Input - Opportunity Title");
  write("Sector of Work", payload.sector || payload["Sector of Work"] || "Other");
  write("Donor / Publisher / Bid Authority", payload.donor || payload["Donor / Publisher"] || "Pending Input");
  write("Country / Location", payload.country || payload["Country / Location"] || "Pending Input");
  write("Submission Date - Local Source Time", payload.sourceDeadline || payload["Source Deadline"] || "Pending Input");
  write("Submission Time Zone", payload.sourceTimeZone || payload["Source Time Zone"] || "BST");
  write("Submission Date & Time - Bangladesh Time", payload.bdDeadline || payload["Bangladesh Deadline"] || "Pending Input");
  write("Submission Date & Time - International Time", payload.internationalDeadline || "Pending Input");
  write("Submission Mode", payload.submissionMode || payload["Submission Mode"] || "Not Mentioned");
  write("Attachments / Source Files", payload.sourceFileLink || payload["Source File Link"] || "");
  write("Internal Lead Person", payload.internalLead || payload["Internal Lead"] || getConfig_("DEFAULT_LEAD") || "Pending Input");
  write("Go/No-Go Decision", payload.goNoGo || payload["Initial Go/No-Go"] || "Pending");
  write("Risk Level", payload.risk || payload["Risk Level"] || "Medium");
  write("Gaps / Pending Input", payload.gaps || "");
  write("Last Updated", new Date());
  write("Notes", payload.notes || "");
  sheet.getRange(row, 1, 1, rowValues.length).setValues([rowValues]);
  log_("INFO", "Add New Opportunity", id, `Created row ${row}.`);

  let folder = null;
  if (options && options.createFolder) {
    folder = createDriveFolderForOpportunity_(id);
  }
  if (options && options.createChecklist) createChecklistForOpportunity_(id);
  if (options && options.createDates) createKeyDateRowsForOpportunity_(id);
  return { id, row, folderUrl: folder ? folder.url : "" };
}

function nextOpportunityId_(documentType) {
  const prefixMap = {
    "EoI": "EOI",
    "REoI": "REOI",
    "RFP": "RFP",
    "ToR": "TOR",
    "RFQ": "RFQ",
    "Addendum": "ADD",
    "Clarification": "CLR",
    "Contract Notice": "CN"
  };
  const prefix = prefixMap[documentType] || "OPP";
  const year = Utilities.formatDate(new Date(), OC.timeZone, "yyyy");
  const regex = new RegExp(`^${prefix}-${year}-(\\d{3})$`);
  const existing = getOpportunityList_().map(o => o.id);
  let max = 0;
  existing.forEach(id => {
    const m = regex.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  });
  return `${prefix}-${year}-${String(max + 1).padStart(3, "0")}`;
}

function generateOpportunityIdForSelected_() {
  const sheet = getSheet_(OC.sheets.tracker);
  const row = SpreadsheetApp.getActiveSheet().getName() === OC.sheets.tracker
    ? SpreadsheetApp.getActiveRange().getRow()
    : 0;
  if (row < OC.firstDataRow) throw new Error("Select a tracker data row first.");
  return generateOpportunityIdForRow_(row, false);
}

function generateOpportunityIdForRow_(row, overwrite) {
  const sheet = getSheet_(OC.sheets.tracker);
  const map = getHeaderMap_(sheet);
  const idCol = map["Opportunity ID"];
  const docTypeCol = map["Document Type"];
  if (!idCol || !docTypeCol) throw new Error("Required columns not found.");
  const existingId = valueText_(sheet.getRange(row, idCol).getValue());
  if (existingId && !overwrite) return { id: existingId, row, changed: false };
  const docType = valueText_(sheet.getRange(row, docTypeCol).getValue()) || "EoI";
  const id = nextOpportunityId_(docType);
  sheet.getRange(row, idCol).setValue(id);
  setLastUpdated_(row);
  log_("INFO", "Generate Opportunity ID", id, `Generated ID on row ${row}.`);
  return { id, row, changed: true };
}

function createDriveFolderForOpportunity_(opportunityId) {
  ensureSetup_();
  const opp = getOpportunityById_(opportunityId);
  const id = valueText_(opp["Opportunity ID"]);
  const title = valueText_(opp["Opportunity Title"]) || "Opportunity Title";
  const parent = getUpcomingRootFolder_();
  const folderName = `${id} - ${cleanFileName_(title)}`;
  const folder = getOrCreateChildFolder_(parent, folderName);
  OC.opportunitySubfolders.forEach(name => getOrCreateChildFolder_(folder, name));

  const sheet = getSheet_(OC.sheets.tracker);
  const map = getHeaderMap_(sheet);
  if (map["Attachments / Source Files"]) {
    sheet.getRange(opp._row, map["Attachments / Source Files"]).setValue(folder.getUrl());
    setLastUpdated_(opp._row);
  }
  log_("INFO", "Create Drive Folder", id, folder.getUrl());
  return { id, name: folder.getName(), url: folder.getUrl() };
}

function getUpcomingRootFolder_() {
  const configured = getConfig_("UPCOMING_FOLDER_ID");
  if (configured) return DriveApp.getFolderById(configured);
  const root = DriveApp.getRootFolder();
  const bd = getOrCreateChildFolder_(root, "Business Development");
  const register = getOrCreateChildFolder_(bd, "Opportunities Register 2026");
  const upcoming = getOrCreateChildFolder_(register, "01_Upcoming");
  setConfig_("UPCOMING_FOLDER_ID", upcoming.getId());
  return upcoming;
}

function getOrCreateChildFolder_(parent, name) {
  const existing = parent.getFoldersByName(name);
  if (existing.hasNext()) return existing.next();
  return parent.createFolder(name);
}

function createChecklistForOpportunity_(opportunityId) {
  ensureSetup_();
  const opp = getOpportunityById_(opportunityId);
  const sheet = getSheet_(OC.sheets.checklist);
  const map = getHeaderMap_(sheet);
  const existing = getRowsAsObjects_(OC.sheets.checklist)
    .filter(r => valueText_(r["Opportunity ID"]) === opportunityId)
    .map(r => valueText_(r["Required Document"]).toLowerCase());
  const defaults = [
    ["Cover Letter", "Pending Input", "Proposal Coordinator"],
    ["Technical Proposal", "Pending Input", "Technical Lead"],
    ["Financial Proposal", "Pending Input", "Finance"],
    ["CV of Team Leader", "Pending Input", "CV Manager"],
    ["CV of Sector Expert(s)", "Pending Input", "CV Manager"],
    ["Trade License", "Pending Input", "Admin"],
    ["VAT Certificate", "Pending Input", "Admin"],
    ["TIN Certificate", "Pending Input", "Admin"],
    ["Audit Report", "Pending Input", "Finance"],
    ["Bank Solvency / Bank Statement", "Pending Input", "Finance"],
    ["Authorization Letter", "Pending Input", "BD Lead"],
    ["Signed ToR / Forms", "Pending Input", "Proposal Coordinator"],
    ["Final Submission Package Review", "Manual rule", "Final Reviewer"]
  ];
  let added = 0;
  defaults.forEach(item => {
    if (existing.indexOf(item[0].toLowerCase()) >= 0) return;
    const row = Math.max(sheet.getLastRow() + 1, OC.firstDataRow);
    const values = new Array(sheet.getLastColumn()).fill("");
    setByHeader_(values, map, "Opportunity ID", opportunityId);
    setByHeader_(values, map, "Required Document", item[0]);
    setByHeader_(values, map, "Source Clause / Page", item[1]);
    setByHeader_(values, map, "Responsible Person", item[2]);
    setByHeader_(values, map, "Status", "Not Started");
    setByHeader_(values, map, "File Link", "");
    setByHeader_(values, map, "Remarks", "");
    sheet.getRange(row, 1, 1, values.length).setValues([values]);
    added += 1;
  });
  log_("INFO", "Create Checklist", opportunityId, `Added ${added} rows.`);
  return { id: opportunityId, added };
}

function createKeyDateRowsForOpportunity_(opportunityId) {
  ensureSetup_();
  const opp = getOpportunityById_(opportunityId);
  const sheet = getSheet_(OC.sheets.dates);
  const map = getHeaderMap_(sheet);
  const existing = getRowsAsObjects_(OC.sheets.dates)
    .filter(r => valueText_(r["Opportunity ID"]) === opportunityId)
    .map(r => valueText_(r["Event Type"]));
  const rows = [
    {
      event: "Submission Deadline",
      source: opp["Submission Date - Local Source Time"],
      tz: opp["Submission Time Zone"],
      bd: opp["Submission Date & Time - Bangladesh Time"]
    },
    {
      event: "ToR Discussion",
      source: opp["ToR / Pre-bid Discussion Date"],
      tz: opp["Submission Time Zone"],
      bd: opp["ToR / Pre-bid Discussion Date"]
    },
    {
      event: "Clarification Deadline",
      source: opp["Question / Clarification Deadline"],
      tz: opp["Submission Time Zone"],
      bd: opp["Question / Clarification Deadline"]
    }
  ];
  let added = 0;
  rows.forEach(item => {
    if (existing.indexOf(item.event) >= 0) return;
    const row = Math.max(sheet.getLastRow() + 1, OC.firstDataRow);
    const values = new Array(sheet.getLastColumn()).fill("");
    setByHeader_(values, map, "Opportunity ID", opportunityId);
    setByHeader_(values, map, "Event Type", item.event);
    setByHeader_(values, map, "Date & Time - Source Time", item.source || "Pending Input");
    setByHeader_(values, map, "Time Zone", item.tz || "Pending Input");
    setByHeader_(values, map, "Bangladesh Time", item.bd || "Pending Input");
    setByHeader_(values, map, "Reminder Date", "Pending Input");
    setByHeader_(values, map, "Responsible Person", opp["Internal Lead Person"] || "Pending Input");
    setByHeader_(values, map, "Status", "Not Started");
    sheet.getRange(row, 1, 1, values.length).setValues([values]);
    added += 1;
  });
  return { id: opportunityId, added };
}

function createCalendarRemindersForOpportunity_(opportunityId) {
  ensureSetup_();
  createKeyDateRowsForOpportunity_(opportunityId);
  const opp = getOpportunityById_(opportunityId);
  const calendar = getConfiguredCalendar_();
  const title = valueText_(opp["Opportunity Title"]);
  const events = getRowsAsObjects_(OC.sheets.dates)
    .filter(r => valueText_(r["Opportunity ID"]) === opportunityId);
  let created = 0;
  let skipped = 0;
  events.forEach(row => {
    const when = parseDate_(row["Bangladesh Time"]);
    if (!when) {
      skipped += 1;
      return;
    }
    const eventType = valueText_(row["Event Type"]);
    const eventTitle = `${opportunityId} - ${title} - ${eventType}`;
    if (calendarEventExists_(calendar, eventTitle, when)) {
      skipped += 1;
      return;
    }
    const end = new Date(when.getTime() + 30 * 60 * 1000);
    const event = calendar.createEvent(eventTitle, when, end, {
      description: buildCalendarDescription_(opp, row)
    });
    if (eventType === "Submission Deadline") {
      event.addPopupReminder(7 * 24 * 60);
      event.addPopupReminder(3 * 24 * 60);
      event.addPopupReminder(24 * 60);
      event.addPopupReminder(4 * 60);
    } else {
      event.addPopupReminder(24 * 60);
      event.addPopupReminder(2 * 60);
    }
    created += 1;
  });
  log_("INFO", "Create Calendar Reminders", opportunityId, `Created ${created}, skipped ${skipped}.`);
  return { id: opportunityId, created, skipped };
}

function getConfiguredCalendar_() {
  const id = getConfig_("CALENDAR_ID");
  return id ? CalendarApp.getCalendarById(id) : CalendarApp.getDefaultCalendar();
}

function calendarEventExists_(calendar, title, date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return calendar.getEvents(start, end).some(e => e.getTitle() === title);
}

function buildCalendarDescription_(opp, eventRow) {
  return [
    `Opportunity ID: ${valueText_(opp["Opportunity ID"])}`,
    `Title: ${valueText_(opp["Opportunity Title"])}`,
    `Donor: ${valueText_(opp["Donor / Publisher / Bid Authority"])}`,
    `Event: ${valueText_(eventRow["Event Type"])}`,
    `Source Time: ${valueText_(eventRow["Date & Time - Source Time"])} ${valueText_(eventRow["Time Zone"])}`,
    `Bangladesh Time: ${formatValue_(eventRow["Bangladesh Time"])}`,
    `Folder: ${valueText_(opp["Attachments / Source Files"])}`
  ].join("\n");
}

function updateStatusForOpportunity_(opportunityId, status, notes) {
  ensureSetup_();
  if (OC.statuses.indexOf(status) === -1) throw new Error(`Invalid status: ${status}`);
  const row = findOpportunityRow_(opportunityId);
  const sheet = getSheet_(OC.sheets.tracker);
  const map = getHeaderMap_(sheet);
  sheet.getRange(row, map["Status"]).setValue(status);
  if (notes && map["Notes"]) {
    const current = valueText_(sheet.getRange(row, map["Notes"]).getValue());
    sheet.getRange(row, map["Notes"]).setValue(`${current ? current + "\n" : ""}${dateStamp_()} - ${notes}`);
  }
  setLastUpdated_(row);
  log_("INFO", "Update Status", opportunityId, `Status set to ${status}.`);
  return { id: opportunityId, status };
}

function buildDailyFollowUpMessage_() {
  ensureSetup_();
  const today = startOfDay_(new Date());
  const weekEnd = new Date(today);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const opportunities = getRowsAsObjects_(OC.sheets.tracker).filter(r => valueText_(r["Opportunity ID"]));
  const dates = getRowsAsObjects_(OC.sheets.dates).filter(r => valueText_(r["Opportunity ID"]));

  const dueToday = dates.filter(r => isSameDay_(parseDate_(r["Bangladesh Time"]), today));
  const dueWeek = dates.filter(r => {
    const d = parseDate_(r["Bangladesh Time"]);
    return d && d > today && d <= weekEnd;
  });
  const pending = opportunities.filter(r => ["Pending", "Need Partner", "Need Expert", "Go/No-Go Pending"].indexOf(valueText_(r["Go/No-Go Decision"]) || valueText_(r["Status"])) >= 0);
  const gaps = opportunities.filter(r => valueText_(r["Gaps / Pending Input"]) || valueText_(r["Risk Level"]) === "High");

  const lines = [];
  lines.push(`Daily Opportunity Follow-up - ${Utilities.formatDate(new Date(), OC.timeZone, "dd MMM yyyy")}`);
  lines.push("");
  addMessageSection_(lines, "1. Due Today", dueToday.map(r => formatDateRow_(r)));
  addMessageSection_(lines, "2. Due This Week", dueWeek.map(r => formatDateRow_(r)));
  addMessageSection_(lines, "3. Pending Go/No-Go", pending.map(r => `- ${valueText_(r["Opportunity ID"])} - ${valueText_(r["Opportunity Title"])} - Decision: ${valueText_(r["Go/No-Go Decision"]) || valueText_(r["Status"])} - Owner: ${valueText_(r["Internal Lead Person"]) || "Pending Input"}`));
  addMessageSection_(lines, "4. Critical Gaps", gaps.map(r => `- ${valueText_(r["Opportunity ID"])} - ${valueText_(r["Opportunity Title"])} - Risk: ${valueText_(r["Risk Level"])} - Gap: ${valueText_(r["Gaps / Pending Input"]) || "High risk; review required"}`));
  const message = lines.join("\n");
  appendFollowupLog_(message);
  return message;
}

function addMessageSection_(lines, title, items) {
  lines.push(title);
  if (!items.length) lines.push("- None");
  items.forEach(item => lines.push(item));
  lines.push("");
}

function formatDateRow_(row) {
  return `- ${valueText_(row["Opportunity ID"])} - ${valueText_(row["Event Type"])} - ${formatValue_(row["Bangladesh Time"])} BST - Owner: ${valueText_(row["Responsible Person"]) || "Pending Input"}`;
}

function appendFollowupLog_(message) {
  const sheet = getSheet_(OC.sheets.followup);
  const map = getHeaderMap_(sheet);
  const row = Math.max(sheet.getLastRow() + 1, OC.firstDataRow);
  const values = new Array(sheet.getLastColumn()).fill("");
  setByHeader_(values, map, "Date", new Date());
  setByHeader_(values, map, "Category", "Information Update");
  setByHeader_(values, map, "Title / Topic", "Generated daily follow-up message");
  setByHeader_(values, map, "Owner", Session.getActiveUser().getEmail() || "User");
  setByHeader_(values, map, "Next Action", "Share in Google Chat or WhatsApp after review.");
  setByHeader_(values, map, "Status", "Drafting");
  setByHeader_(values, map, "Notes", message);
  sheet.getRange(row, 1, 1, values.length).setValues([values]);
}

function runReadinessCheckForOpportunity_(opportunityId) {
  ensureSetup_();
  const opp = getOpportunityById_(opportunityId);
  const checklist = getRowsAsObjects_(OC.sheets.checklist).filter(r => valueText_(r["Opportunity ID"]) === opportunityId);
  const experts = getRowsAsObjects_(OC.sheets.experts).filter(r => valueText_(r["Opportunity ID"]) === opportunityId);
  const sources = getRowsAsObjects_(OC.sheets.sources).filter(r => valueText_(r["Opportunity ID"]) === opportunityId);

  const checks = [
    check_("Source ToR/EoI/RFP attached", hasRealLink_(opp["Attachments / Source Files"]) || sources.some(r => hasRealLink_(r["Google Drive Link"])), "Attach source files and paste Drive links."),
    check_("Submission deadline verified", notPending_(opp["Submission Date - Local Source Time"]), "Enter the donor/source deadline exactly as written."),
    check_("Bangladesh time conversion checked", notPending_(opp["Submission Date & Time - Bangladesh Time"]), "Convert and record the deadline in Bangladesh Standard Time."),
    check_("Submission email or address verified", submissionAddressReady_(opp), "Verify email, portal, hardcopy, or courier details."),
    check_("Legal documents checklist completed", legalChecklistReady_(checklist), "Legal/admin documents must be Ready, Submitted, or Not Required."),
    check_("CV/expert requirements checked", expertsReady_(experts), "Create expert/CV rows and resolve CV gaps."),
    check_("Technical and financial proposal instructions checked", proposalInstructionsReady_(opp), "Confirm technical and financial instructions from source documents."),
    check_("Addenda/clarifications reviewed", addendaReviewed_(sources), "Review addenda and official clarifications or mark Not Applicable in notes."),
    check_("Final package reviewed by responsible person", finalReviewReady_(checklist), "Final Submission Package Review row must be Ready or Submitted.")
  ];
  const gaps = checks.filter(c => c.status === "Gap");
  const warnings = checks.filter(c => c.status === "Warning");
  const result = {
    opportunityId,
    title: valueText_(opp["Opportunity Title"]),
    overallStatus: gaps.length ? "Not Ready" : warnings.length ? "Review Needed" : "Ready",
    passed: checks.filter(c => c.status === "Pass").length,
    gaps: gaps.length,
    warnings: warnings.length,
    checks
  };
  const sheet = getSheet_(OC.sheets.readiness);
  sheet.appendRow([
    new Date(),
    opportunityId,
    result.title,
    result.overallStatus,
    result.passed,
    result.gaps,
    result.warnings,
    JSON.stringify(checks)
  ]);
  log_("INFO", "Run Readiness Check", opportunityId, result.overallStatus);
  return result;
}

function check_(label, passed, gapText) {
  return { check: label, status: passed ? "Pass" : "Gap", note: passed ? "OK" : gapText };
}

function legalChecklistReady_(rows) {
  const legalRows = rows.filter(r => /trade|vat|tin|audit|bank|license|legal/i.test(valueText_(r["Required Document"])));
  if (!legalRows.length) return false;
  return legalRows.every(r => ["Ready", "Submitted", "Not Required"].indexOf(valueText_(r["Status"])) >= 0);
}

function expertsReady_(rows) {
  if (!rows.length) return false;
  return rows.every(r => ["Yes", "Not Required"].indexOf(valueText_(r["CV Available?"])) >= 0 && !valueText_(r["CV Gap"]));
}

function proposalInstructionsReady_(opp) {
  return notPending_(opp["Financial Proposal Required?"]) &&
    notPending_(opp["Technical Proposal Required?"]) &&
    notPending_(opp["Key Instructions"]) &&
    valueText_(opp["Financial Proposal Required?"]) !== "Not Mentioned" &&
    valueText_(opp["Technical Proposal Required?"]) !== "Not Mentioned";
}

function addendaReviewed_(sources) {
  if (!sources.length) return false;
  const addenda = sources.filter(r => /addendum|clarification/i.test(`${valueText_(r["Document Type"])} ${valueText_(r["Source Document"])}`));
  if (!addenda.length) return sources.some(r => /not applicable|reviewed|no addenda/i.test(valueText_(r["Notes"])));
  return addenda.every(r => /reviewed|checked/i.test(valueText_(r["Notes"])));
}

function finalReviewReady_(rows) {
  return rows.some(r => /final submission package review/i.test(valueText_(r["Required Document"])) && ["Ready", "Submitted"].indexOf(valueText_(r["Status"])) >= 0);
}

function submissionAddressReady_(opp) {
  const mode = valueText_(opp["Submission Mode"]);
  if (!mode || mode === "Not Mentioned") return false;
  if (/email/i.test(mode) && !hasEmail_(opp["Softcopy Email Address"])) return false;
  if (/hardcopy|courier/i.test(mode) && !notPending_(opp["Hardcopy Address"])) return false;
  return true;
}

function exportSubmissionSummaryForOpportunity_(opportunityId) {
  ensureSetup_();
  const opp = getOpportunityById_(opportunityId);
  const readiness = runReadinessCheckForOpportunity_(opportunityId);
  const checklist = getRowsAsObjects_(OC.sheets.checklist).filter(r => valueText_(r["Opportunity ID"]) === opportunityId);
  const experts = getRowsAsObjects_(OC.sheets.experts).filter(r => valueText_(r["Opportunity ID"]) === opportunityId);
  const title = `Submission Summary - ${opportunityId} - ${valueText_(opp["Opportunity Title"])}`;
  const doc = DocumentApp.create(cleanFileName_(title).slice(0, 180));
  const body = doc.getBody();
  body.appendParagraph(title).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph(`Generated: ${dateStamp_()}`);
  body.appendParagraph(`Overall readiness: ${readiness.overallStatus}`).setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph("Opportunity Details").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  [
    ["Donor", opp["Donor / Publisher / Bid Authority"]],
    ["Country / Location", opp["Country / Location"]],
    ["Submission Mode", opp["Submission Mode"]],
    ["Source Deadline", opp["Submission Date - Local Source Time"]],
    ["Bangladesh Deadline", opp["Submission Date & Time - Bangladesh Time"]],
    ["Internal Lead", opp["Internal Lead Person"]],
    ["Go/No-Go", opp["Go/No-Go Decision"]],
    ["Risk Level", opp["Risk Level"]],
    ["Drive Folder", opp["Attachments / Source Files"]]
  ].forEach(pair => body.appendParagraph(`${pair[0]}: ${formatValue_(pair[1])}`));

  body.appendParagraph("Readiness Checks").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  readiness.checks.forEach(c => body.appendListItem(`${c.status} - ${c.check}: ${c.note}`));

  body.appendParagraph("Document Checklist").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  checklist.forEach(r => body.appendListItem(`${valueText_(r["Required Document"])} - ${valueText_(r["Status"])} - ${valueText_(r["Responsible Person"])}`));

  body.appendParagraph("Expert / CV Matrix").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  experts.forEach(r => body.appendListItem(`${valueText_(r["Expert Role"])} - CV: ${valueText_(r["CV Available?"])} - Proposed: ${valueText_(r["Proposed Expert"])}`));

  doc.saveAndClose();
  const file = DriveApp.getFileById(doc.getId());
  moveSummaryToOpportunityFolder_(file, opp);
  const url = doc.getUrl();
  getSheet_(OC.sheets.summaries).appendRow([new Date(), opportunityId, url, readiness.overallStatus, Session.getActiveUser().getEmail() || "User", "Generated by Opportunity Console"]);
  log_("INFO", "Export Submission Summary", opportunityId, url);
  return { id: opportunityId, url, readinessStatus: readiness.overallStatus };
}

function moveSummaryToOpportunityFolder_(file, opp) {
  const folderId = extractDriveId_(opp["Attachments / Source Files"]);
  if (!folderId) return;
  try {
    const folder = DriveApp.getFolderById(folderId);
    const target = getOrCreateChildFolder_(folder, "06_Submission Package");
    target.addFile(file);
    DriveApp.getRootFolder().removeFile(file);
  } catch (err) {
    log_("WARN", "Move Submission Summary", valueText_(opp["Opportunity ID"]), err.message);
  }
}

function setupOpportunityForms_() {
  const ss = SpreadsheetApp.getActive();
  const forms = [
    createOrReuseForm_("NEW_OPPORTUNITY_FORM_ID", "IP3 - New Opportunity Intake Form", buildOpportunityForm_),
    createOrReuseForm_("DOCUMENT_CHECKLIST_FORM_ID", "IP3 - Document Checklist Form", buildChecklistForm_),
    createOrReuseForm_("EXPERT_CV_FORM_ID", "IP3 - Expert/CV Matrix Form", buildExpertForm_),
    createOrReuseForm_("DAILY_FOLLOWUP_FORM_ID", "IP3 - Daily Follow-up Form", buildFollowupForm_)
  ];
  forms.forEach(form => form.form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId()));
  installFormTrigger_("NEW_OPPORTUNITY_FORM_ID", "handleOpportunityIntakeFormSubmit");
  installFormTrigger_("DOCUMENT_CHECKLIST_FORM_ID", "handleDocumentChecklistFormSubmit");
  installFormTrigger_("EXPERT_CV_FORM_ID", "handleExpertCvFormSubmit");
  installFormTrigger_("DAILY_FOLLOWUP_FORM_ID", "handleDailyFollowupFormSubmit");
  return forms.map(f => ({ name: f.form.getTitle(), id: f.form.getId(), editUrl: f.form.getEditUrl(), liveUrl: f.form.getPublishedUrl() }));
}

function createOrReuseForm_(configKey, title, builder) {
  const existingId = getConfig_(configKey);
  if (existingId) {
    try {
      return { form: FormApp.openById(existingId), created: false };
    } catch (err) {
      setConfig_(configKey, "");
    }
  }
  const form = FormApp.create(title);
  form.setDescription("Created by the IP3 Opportunity Console. Responses are routed into the master opportunity tracker.");
  builder(form);
  setConfig_(configKey, form.getId());
  return { form, created: true };
}

function buildOpportunityForm_(form) {
  addText_(form, "Opportunity Title", true);
  addList_(form, "Document Type", OC.documentTypes, true);
  addText_(form, "Donor / Publisher", true);
  addList_(form, "Sector", OC.sectors, true);
  addText_(form, "Country / Location", true);
  form.addDateTimeItem().setTitle("Source Deadline").setRequired(false);
  addList_(form, "Source Time Zone", OC.timeZones, true);
  form.addDateTimeItem().setTitle("Bangladesh Deadline").setRequired(false);
  addList_(form, "Submission Mode", OC.submissionModes, true);
  addText_(form, "Source File Link", false);
  addText_(form, "Internal Lead", false);
  addList_(form, "Initial Go/No-Go", OC.goNoGo, true);
  addList_(form, "Risk Level", OC.risks, true);
  form.addParagraphTextItem().setTitle("Notes").setRequired(false);
}

function buildChecklistForm_(form) {
  addText_(form, "Opportunity ID", true);
  addText_(form, "Required Document", true);
  addText_(form, "Source Clause / Page", false);
  addText_(form, "Responsible Person", true);
  addList_(form, "Status", OC.checklistStatuses, true);
  addText_(form, "File Link", false);
  form.addParagraphTextItem().setTitle("Remarks").setRequired(false);
}

function buildExpertForm_(form) {
  addText_(form, "Opportunity ID", true);
  addText_(form, "Expert Role", true);
  form.addParagraphTextItem().setTitle("Required Qualification").setRequired(false);
  form.addParagraphTextItem().setTitle("Required Experience").setRequired(false);
  form.addParagraphTextItem().setTitle("Required Skills").setRequired(false);
  addList_(form, "CV Available?", OC.cvAvailable, true);
  addText_(form, "Proposed Expert", false);
  form.addParagraphTextItem().setTitle("CV Gap").setRequired(false);
}

function buildFollowupForm_(form) {
  form.addDateItem().setTitle("Date").setRequired(true);
  addList_(form, "Category", ["Due Today", "Due This Week", "Pending Go/No-Go", "Critical Gap", "Information Update"], true);
  addText_(form, "Opportunity ID", false);
  addText_(form, "Owner", true);
  form.addParagraphTextItem().setTitle("Next Action").setRequired(true);
  form.addDateItem().setTitle("Due Date").setRequired(false);
  addList_(form, "Status", ["Not Started", "Drafting", "Under Review", "Ready", "Submitted", "Pending Input", "Gap"], true);
  form.addParagraphTextItem().setTitle("Notes").setRequired(false);
}

function addText_(form, title, required) {
  form.addTextItem().setTitle(title).setRequired(Boolean(required));
}

function addList_(form, title, values, required) {
  form.addListItem().setTitle(title).setChoiceValues(values).setRequired(Boolean(required));
}

function installFormTrigger_(configKey, handler) {
  const formId = getConfig_(configKey);
  if (!formId) return;
  const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === handler);
  if (!exists) ScriptApp.newTrigger(handler).forForm(FormApp.openById(formId)).onFormSubmit().create();
}

function handleOpportunityIntakeFormSubmit(e) {
  const data = responseMapFromFormEvent_(e);
  createOpportunity_(data, { createFolder: true, createChecklist: true, createDates: true });
}

function handleDocumentChecklistFormSubmit(e) {
  appendMappedFormRow_(OC.sheets.checklist, responseMapFromFormEvent_(e));
}

function handleExpertCvFormSubmit(e) {
  appendMappedFormRow_(OC.sheets.experts, responseMapFromFormEvent_(e));
}

function handleDailyFollowupFormSubmit(e) {
  appendMappedFormRow_(OC.sheets.followup, responseMapFromFormEvent_(e));
}

function appendMappedFormRow_(sheetName, data) {
  const sheet = getSheet_(sheetName);
  const map = getHeaderMap_(sheet);
  const rowValues = new Array(sheet.getLastColumn()).fill("");
  Object.keys(data).forEach(key => setByHeader_(rowValues, map, key, data[key]));
  sheet.getRange(Math.max(sheet.getLastRow() + 1, getHeaderRow_(sheetName) + 1), 1, 1, rowValues.length).setValues([rowValues]);
}

function responseMapFromFormEvent_(e) {
  const data = {};
  if (e && e.response) {
    e.response.getItemResponses().forEach(ir => {
      data[ir.getItem().getTitle()] = ir.getResponse();
    });
  } else if (e && e.namedValues) {
    Object.keys(e.namedValues).forEach(k => data[k] = e.namedValues[k][0]);
  }
  return data;
}

function readConfig_() {
  const sheet = getSheet_(OC.sheets.config);
  const values = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 3).getValues();
  const config = {};
  values.forEach(row => {
    if (row[0]) config[row[0]] = { value: row[1], notes: row[2] };
  });
  return config;
}

function getConfig_(key) {
  const config = readConfig_();
  return config[key] ? valueText_(config[key].value) : "";
}

function setConfig_(key, value) {
  const sheet = getSheet_(OC.sheets.config);
  const lastRow = sheet.getLastRow();
  const keys = sheet.getRange(2, 1, Math.max(lastRow - 1, 1), 1).getValues();
  for (let i = 0; i < keys.length; i++) {
    if (keys[i][0] === key) {
      sheet.getRange(i + 2, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value, ""]);
}

function setLastUpdated_(trackerRow) {
  const sheet = getSheet_(OC.sheets.tracker);
  const map = getHeaderMap_(sheet);
  if (map["Last Updated"]) sheet.getRange(trackerRow, map["Last Updated"]).setValue(new Date());
}

function setByHeader_(rowValues, map, header, value) {
  if (map[header]) rowValues[map[header] - 1] = value;
}

function log_(level, action, opportunityId, message) {
  try {
    getSheet_(OC.sheets.logs).appendRow([new Date(), level, action, opportunityId || "", message || "", Session.getActiveUser().getEmail() || "User"]);
  } catch (err) {
    // Avoid blocking user actions if logging itself fails.
  }
}

function showTextDialog_(title, text) {
  const html = HtmlService.createHtmlOutput(
    `<div style="font-family:Arial,sans-serif;padding:14px;">
      <h2 style="font-size:16px;margin:0 0 10px;">${htmlEscape_(title)}</h2>
      <textarea style="width:100%;height:360px;font-family:Consolas,monospace;font-size:12px;">${htmlEscape_(text)}</textarea>
      <p style="font-size:12px;color:#555;">Review before sending or marking ready.</p>
    </div>`
  ).setWidth(720).setHeight(500);
  SpreadsheetApp.getUi().showModalDialog(html, title);
}

function formatReadinessResult_(result) {
  const lines = [
    `${result.opportunityId} - ${result.title}`,
    `Overall Status: ${result.overallStatus}`,
    `Passed: ${result.passed} | Gaps: ${result.gaps} | Warnings: ${result.warnings}`,
    ""
  ];
  result.checks.forEach(c => lines.push(`${c.status} - ${c.check}: ${c.note}`));
  return lines.join("\n");
}

function parseDate_(value) {
  if (!value || valueText_(value).match(/pending input|not mentioned|^$/i)) return null;
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) return value;
  const date = new Date(value);
  return isNaN(date.getTime()) ? null : date;
}

function startOfDay_(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isSameDay_(date, day) {
  if (!date) return false;
  return startOfDay_(date).getTime() === startOfDay_(day).getTime();
}

function valueText_(value) {
  if (value === null || value === undefined) return "";
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) return Utilities.formatDate(value, OC.timeZone, "yyyy-MM-dd HH:mm");
  return String(value).trim();
}

function formatValue_(value) {
  return valueText_(value) || "Pending Input";
}

function dateStamp_() {
  return Utilities.formatDate(new Date(), OC.timeZone, "yyyy-MM-dd HH:mm");
}

function notPending_(value) {
  const text = valueText_(value);
  return Boolean(text) && !/pending input|not mentioned|link$/i.test(text);
}

function hasRealLink_(value) {
  return /^https?:\/\//i.test(valueText_(value));
}

function hasEmail_(value) {
  return /.+@.+\..+/.test(valueText_(value));
}

function cleanFileName_(name) {
  return valueText_(name).replace(/[\\/:*?"<>|#%{}~&]/g, " ").replace(/\s+/g, " ").trim() || "Opportunity";
}

function extractDriveId_(urlOrId) {
  const text = valueText_(urlOrId);
  if (!text) return "";
  const match = text.match(/[-\w]{25,}/);
  return match ? match[0] : text;
}

function htmlEscape_(value) {
  return valueText_(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
