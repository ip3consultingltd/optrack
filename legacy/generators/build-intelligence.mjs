import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, "legacy", "rebuilt");
const inputs = path.join(root, "data", "inputs");
const qa = path.join(out,"qa");
const registryName = "Bangladesh_Source_Registry_v1_2026-11-22.xlsx";
const trackerName = "Bangladesh_Opportunity_Scan_Dashboard_2026-11-15.xlsx";
const date = "2026-11-22";
const load = async (name) => SpreadsheetFile.importXlsx(await FileBlob.load(path.join(inputs, name)));
const source = await load(registryName);
const tracker = await load(trackerName);
const [headers, ...inventory] = source.worksheets.getItem("Source Registry").getUsedRange().values;
const opportunityRows = tracker.worksheets.getItem("Opportunity Tracker").getUsedRange().values;
const ops = [
  ["Provenance", "Channel Evidence", "Evidence Date", "Evidence URL", "Scan Cadence", "Review Owner", "Collection Plan", "Verification Gate"],
];

const checks = {
  "SRC-001": ["Official listing reviewed", "https://www.bppa.gov.bd/advertisement-notices/advertisement-services.html", "Scan services pages and amendments; capture agency, package reference and notice PDF."],
  "SRC-003": ["Official gateway reviewed", "https://www.eprocure.gov.bd/", "Review APP separately from active eTenders; reconcile package references with BPPA."],
  "SRC-006": ["Shared endpoint reviewed", "https://www.bppa.gov.bd/advertisement-notices/advertisement-services.html", "Cross-check only; use SRC-001 for discovery. Shared listing URL is intentional."],
  "SRC-007": ["Official listing reviewed", "https://projects.worldbank.org/en/projects-operations/opportunities", "Filter beneficiary country; capture borrower notice and reconcile with national portal."],
  "SRC-008": ["Official gateway reviewed", "https://projects.worldbank.org/en/projects-operations/opportunities", "Distinguish GPN from procurement-plan forecasts; switch to specific notice before bidding."],
  "SRC-009": ["Official guidance reviewed", "https://www.worldbank.org/en/about/corporate-procurement/business-opportunities/operational-consulting-opportunities", "Bank-direct consulting, separate from borrower procurement; confirm vendor workflow."],
  "SRC-012": ["Official listing reviewed", "https://www.adb.org/rss/adbbo.asp", "Use as a rendered CSRN listing, not an assumed RSS endpoint. Preserve Manila time and confirm notice eligibility."],
  "SRC-013": ["Official guidance reviewed", "https://www.adb.org/business/how-to/what-consultant-management-system", "Consultant registration guidance only; find notices via SRC-012."],
  "SRC-032": ["Official listing reviewed", "https://www.ungm.org/Public/Notice", "Use beneficiary country, active flag and notice type; confirm attachments and amendments in agency portal."],
  "SRC-047": ["Official gateway reviewed", "https://www.greenclimate.fund/about/procurement", "Check procurement notices and applicable supplier or Readiness delivery-partner route separately."],
  "SRC-051": ["Official listing reviewed", "https://tender.brac.net/", "Capture BPD reference, last submission, and notice/ToR. Confirm vendor registration and addenda."],
  "SRC-068": ["Official API docs reviewed", "https://apidoc.reliefweb.int/read/resources/jobs/", "Jobs API requires approved appname. Use only for discovery; verify roles on issuer site."],
};

const additions = [
  ["SRC-072","GGGI procurement and active projects","https://gggi.org/procurement/","Climate & environment","Firm","P1","RFP; consulting services","Bangladesh; global","Official gateway / eProcurement","Portal registration per notice","Green growth; climate finance; investment readiness","Distinct from GGGI career vacancies","Discovery feed / gateway","Firm procurement","Official gateway reviewed","Follow active projects and screen scope, applicant class and geography."],
  ["SRC-073","UN Partner Portal partnership opportunities","https://www.unpartnerportal.org/landing/opportunities/","UN system","Firm","P2","CFEI; CSO partnership","Global; Bangladesh and South Asia","Public listings","CSO registration and eligibility","Implementation partnerships; M&E","Not a commercial tender feed","Partnership gateway","Grant / implementing partner","Official listing reviewed","Check nonprofit/CSO applicant requirements before allocating bid time."],
  ["SRC-074","FCDO procurement and supplier portal","https://www.gov.uk/government/organisations/foreign-commonwealth-development-office/about/procurement","Bilateral & EU","Firm","P2","RFP; market engagement; pipeline","Global; country-specific","Official guidance / eSourcing gateway","Jaggaer supplier registration","Governance; economics; climate; technical assistance","Guidance gateway, not a notice feed","Guidance / reference","Reference (non-lead)","Official guidance reviewed","Use the official linked supplier portal; treat market engagement as pipeline."],
  ["SRC-075","BRAC Procurement notice and awards index","https://procurement.brac.net/","NGOs & implementers","Both","P2","Live notices; awards; archive","Bangladesh","Official gateway / archive","Per notice; e-tender for submissions","Evaluation; research; capacity development","Paired with SRC-051; dedupe using BPD reference","Cross-check","Reference (non-lead)","Official gateway reviewed","Verify awards/archive separately and deduplicate against BRAC e-Tender."],
];

function operational(row, check, origin) {
  const [id, , url, , track, priority, , , , , , , , , role, lead] = row;
  const cadence = id === "SRC-006" || id === "SRC-075" ? "As needed"
    : /pipeline|reference|partner/i.test(role) ? "Weekly" : priority === "P1" ? "Daily" : priority === "P2" ? "Weekly" : "Monthly";
  const gate = /forecast|reference/i.test(lead) ? "Not a bid; corroborate against an active official notice"
    : /partnership|implementing/i.test(lead) ? "Check applicant class and partner eligibility"
    : "Verify issuer notice, applicant class, deadline and addenda";
  return [...row, origin, check?.[0] ?? "Not reviewed", check ? date : null, check?.[1] ?? null,
    cadence, track === "Individual" ? "Expert desk" : "BD desk",
    check?.[2] ?? "Manual review; capture official notice reference and verify access before automation", gate];
}

const rows = inventory.map((row) => operational(row, checks[row[0]], "Supplied workbook"));
for (const [id,name,url,family,track,priority,types,reach,collection,access,focus,note,role,lead,evidence,plan] of additions) {
  rows.push(operational([id,name,url,family,track,priority,types,reach,collection,access,focus,note,
    "Official publisher research",date,role,lead,"Manual review","Review per notice","No exact URL duplicate",
    "PASS","SEE CHANNEL EVIDENCE",null,"Use official channel; verify per notice"], [evidence,url,plan], "Research addition"));
}
const columns = [...headers, ...ops[0]];
const [, ...pastedRows] = JSON.parse(await fs.readFile(path.join(inputs, "source-inventory.json"), "utf8"));
if (inventory.length !== 71 || pastedRows.length !== 71 || rows.length !== 75 ||
    !inventory.every((row, i) => row[2] === pastedRows[i][1])) throw Error("Source inventory tie-out failed");

const wb = Workbook.create();
const dash = wb.worksheets.add("Dashboard");
function sheet(name, data, widths, asTable = false) {
  const ws = wb.worksheets.add(name);
  const cols = data[0].length;
  ws.getRangeByIndexes(0, 0, data.length, cols).values = data;
  if (asTable) {
    const table = ws.tables.add(ws.getRangeByIndexes(0, 0, data.length, cols), true, name.replaceAll(" ", "") + "Table");
    table.style = "TableStyleMedium2";
  }
  ws.getRangeByIndexes(0, 0, 1, cols).format = {fill:"#182E46",font:{bold:true,color:"#FFFFFF"},wrapText:true,rowHeight:29};
  ws.getRangeByIndexes(1, 0, data.length - 1, cols).format = {wrapText:true,verticalAlignment:"top",rowHeight:49};
  widths.forEach((width, i) => ws.getRangeByIndexes(0, i, data.length, 1).format.columnWidth = width);
  ws.freezePanes.freezeRows(1);
  return ws;
}
sheet("Source Registry", [columns, ...rows], [13,42,56,22,15,11,25,26,30,32,38,45,34,17,26,33,27,27,29,19,19,17,45,24,26,16,56,16,16,68,62], true);
sheet("Operating Guide", [
  ["Review area","Operating rule"],
  ["Daily","Review P1 active channels and near-term notice amendments; verify official issuer, notice ID, ToR, eligibility and deadline."],
  ["Weekly","Review P2, procurement forecasts, shortlists and partners. Use P3 monthly or as needed."],
  ["Identity","Use issuer + notice/package reference; keep roles from shared pages separate. Aggregator links are corroboration, not canonical evidence."],
  ["Readiness","Publisher page evidence never establishes eligibility or submission readiness. Review applicant class, source time zone and latest amendments."],
  ["Provenance","Columns A:W preserve supplied workbook data. Columns X:AE add operational metadata. Inventory Original reproduces the pasted inventory."],
  ["Publication","No automated fetches configured. Confirm terms, endpoint and credentials before activating a feed. No scraping behind logins."],
  ["Track","Firm, Individual and Both describe discovery. At notice level verify the actual permitted applicant class."],
  ["Timing","Store the source time as written and convert to Dhaka; never infer a missing hour or original time zone."],
], [24,116]);
sheet("Inventory Original", [["Source Name","URL","Family","Match Track","Priority","Notice Types","Geographic Reach","Collection Method","Access / Submission","Focus","Source Notes"],...pastedRows],[42,57,23,16,10,27,27,32,30,38,46],true);
dash.getRange("A1:E1").merge();
dash.getRange("A1").values = [["IP3  |  SOURCE REGISTRY v1"]];
dash.getRange("A1:E1").format = {fill:"#182E46",font:{bold:true,color:"#FFFFFF",size:17},rowHeight:36};
dash.getRange("A2:E2").merge();
dash.getRange("A2").values = [["Bangladesh opportunity intelligence  /  22 Nov 2026  /  Channel coverage, not opportunity counts"]];
dash.getRange("A2:E2").format = {fill:"#EAF3EF",font:{color:"#215941"},rowHeight:26};
dash.getRange("A4:B13").values = [
  ["Inventory / coverage","Sources"],["Total registry rows",null],["Supplied inventory retained",null],["Research additions",null],
  ["Channel evidence recorded",null],["Channel evidence not reviewed",null],["Daily review cadence",null],["Weekly review cadence",null],["Monthly review cadence",null],["As-needed review cadence",null],
];
dash.getRange("B5:B13").formulas = [
  ["=COUNTA(SourceRegistryTable[Source ID])"],["=COUNTIF(SourceRegistryTable[Provenance],\"Supplied workbook\")"],
  ["=COUNTIF(SourceRegistryTable[Provenance],\"Research addition\")"],["=COUNTA(SourceRegistryTable[Evidence Date])"],
  ["=COUNTIF(SourceRegistryTable[Channel Evidence],\"Not reviewed\")"],["=COUNTIF(SourceRegistryTable[Scan Cadence],\"Daily\")"],
  ["=COUNTIF(SourceRegistryTable[Scan Cadence],\"Weekly\")"],["=COUNTIF(SourceRegistryTable[Scan Cadence],\"Monthly\")"],
  ["=COUNTIF(SourceRegistryTable[Scan Cadence],\"As needed\")"],
];
dash.getRange("D4:E4").values = [["Source family","Sources"]];
const families = [...new Set(rows.map((row) => row[3]))];
dash.getRangeByIndexes(4, 3, families.length, 1).values = families.map((value) => [value]);
dash.getRangeByIndexes(4, 4, families.length, 1).formulas = families.map((_, i) => [`=COUNTIF(SourceRegistryTable[Family],D${i+5})`]);
for (const range of ["A4:B4","D4:E4"]) dash.getRange(range).format = {fill:"#182E46",font:{bold:true,color:"#FFFFFF"},rowHeight:23};
for (const range of ["B5:B13","E5:E11"]) dash.getRange(range).format = {fill:"#EAF3EF",font:{bold:true,color:"#215941"}};
for (const [col,w] of [["A",34],["B",13],["C",5],["D",28],["E",14]]) dash.getRange(`${col}:${col}`).format.columnWidth = w;
dash.getRange("A14:E14").merge();
dash.getRange("A14").values = [["Evidence means the linked channel or guidance was reviewed, not that every posting was verified."]];
dash.getRange("A14:E14").format = {fill:"#FFF3DF",font:{color:"#765016"},rowHeight:26};
await fs.mkdir(qa, {recursive:true});
const workbookPath = path.join(out, "IP3_Bangladesh_Source_Registry_v1.xlsx");
await (await SpreadsheetFile.exportXlsx(wb)).save(workbookPath);
const rebuilt = await SpreadsheetFile.importXlsx(await FileBlob.load(workbookPath));
const exported = rebuilt.worksheets.getItem("Source Registry").getUsedRange().values;
if (exported.length !== 76 || !inventory.every((row,i) => JSON.stringify(row) === JSON.stringify(exported[i+1].slice(0,23)))) {
  throw Error("Export changed the supplied source cells");
}
const kpis = rebuilt.worksheets.getItem("Dashboard").getRange("B5:B9").values.flat();
if (JSON.stringify(kpis) !== JSON.stringify([75,71,4,16,59])) throw Error(`Unexpected KPI values: ${kpis}`);
const preview = await wb.render({sheetName:"Dashboard",range:"A1:E15",scale:1,format:"png"});
await fs.writeFile(path.join(qa,"registry-dashboard.png"),new Uint8Array(await preview.arrayBuffer()));
const published = {
  trackerName, registryName: path.basename(workbookPath),
  opportunityRows, registryRows: exported,
};
await fs.writeFile(path.join(out,"snapshot.json"), JSON.stringify(published,null,2)+"\n");
console.log({workbookPath, opportunityRows:opportunityRows.filter((r)=>String(r[0]).startsWith("OPP-")).length, inventory:inventory.length, added:additions.length, reviewed:kpis[3]});
