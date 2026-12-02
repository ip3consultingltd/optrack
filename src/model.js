export const ZONE = "Asia/Dhaka";
const DAY = 86400000;
const dateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
export const text = (v) => String(v ?? "").trim();
const norm = (v) => text(v).toLowerCase().replace(/\s+/g, " ");
const pick = (r, ...headers) => headers.map((h) => r[norm(h)]).find((v) => v != null && text(v)) ?? "";
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export function isoDate(value) {
  if (value instanceof Date) return Number.isNaN(+value) ? "" : value.toISOString().slice(0, 10);
  if (typeof value === "number" && Number.isFinite(value) && value > 1000 && value < 2958466) {
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * DAY).toISOString().slice(0, 10);
  }
  const s = text(value);
  if (isDate(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s) && isDate(s.slice(0, 10))) return s.slice(0, 10);
  return "";
}

export function clockTime(value) {
  if (value instanceof Date && !Number.isNaN(+value)) return value.toISOString().slice(11, 16);
  if (typeof value === "number" && value >= 0 && value < 1) {
    const min = Math.round(value * 1440);
    return min < 1440 ? [Math.floor(min / 60), min % 60].map((n) => String(n).padStart(2, "0")).join(":") : "";
  }
  const match = text(value).match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return "";
  let h = Number(match[1]);
  const m = Number(match[2]);
  if (m > 59 || (match[3] ? h < 1 || h > 12 : h > 23)) return "";
  if (match[3]) h = h % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0);
  return [h, m].map((n) => String(n).padStart(2, "0")).join(":");
}

export function safeLink(value) {
  try {
    const u = new URL(text(value));
    return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
  } catch { return ""; }
}

export function channel(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (/(^|\.)bppa\.gov\.bd$/.test(host)) return "BPPA";
    if (/(^|\.)eprocure\.gov\.bd$/.test(host)) return "National e-GP";
    if (/(^|\.)adb\.org$/.test(host)) return "ADB CMS";
    if (/(^|\.)worldbank\.org$/.test(host)) return "World Bank";
    if (/(^|\.)ungm\.org$/.test(host)) return "UNGM";
    if (/(^|\.)unicef\.org$/.test(host)) return "UNICEF";
    if (/(^|\.)brac\.net$/.test(host)) return "BRAC e-Tender";
    return host;
  } catch { return "No source"; }
}

export function tableRows(rows, required) {
  const idx = rows.findIndex((row) => required.every((alts) => alts.some((h) => row.map(norm).includes(norm(h)))));
  if (idx < 0) return null;
  const headers = rows[idx].map(norm);
  return rows.slice(idx + 1).flatMap((row, i) => row.some((v) => text(v))
    ? [{ record: Object.fromEntries(headers.map((h, j) => [h, row[j] ?? ""])), row: idx + i + 2 }] : []);
}

const opportunityHeaders = [["Opportunity ID"], ["Opportunity Title / Reference", "Opportunity Title", "Title"]];
const sourceHeaders = [["Source ID"], ["Source Name"], ["URL"]];

export function parseOpportunities(rows, file, tab = "Opportunity Tracker") {
  const data = tableRows(rows, opportunityHeaders);
  if (!data) return null;
  const records = data.flatMap(({ record: r, row }) => {
    const id = text(pick(r,"Opportunity ID"));
    const title = text(pick(r,"Opportunity Title / Reference","Opportunity Title","Title"));
    if (!id || !title || /^example[:\s]/i.test(title)) return [];
    const dhaka = pick(r,"Submission Date & Time - Bangladesh Time","Submission Date & Time — Bangladesh Time","Bangladesh Time");
    const separateDate = pick(r,"Submission Date");
    const dateValue = dhaka || separateDate;
    const time = clockTime(pick(r,"Time (Dhaka)")) ||
      (dhaka instanceof Date && dhaka.toISOString().slice(11,16) !== "00:00" ? clockTime(dhaka) : "") ||
      (typeof dhaka === "number" && dhaka % 1 ? clockTime(dhaka % 1) : "") ||
      clockTime(text(dhaka).match(/[T ](\d{2}:\d{2})/)?.[1]);
    const url = safeLink(pick(r,"Official Source","Official Source URL"));
    const type = text(pick(r,"Opportunity Type","Document Type"));
    return [{
      id, title, type, track: trackOf(type), url, channel: channel(url), origin: file, tab, row,
      sector: text(pick(r,"Sector","Sector of Work")), issuer: text(pick(r,"Issuer / Donor","Donor / Publisher / Bid Authority")),
      location: text(pick(r,"Location","Country / Location")), publication: isoDate(pick(r,"Publication Date")),
      date: isoDate(dateValue), time, rawDeadline: text(pick(r,"Submission Date — Local Source Time","Source Deadline","Original Deadline")) ||
        (!isoDate(dateValue) ? text(dateValue) : ""),
      status: text(pick(r,"Status")), fit: text(pick(r,"Fit")), decision: text(pick(r,"Go / No-Go","Go/No-Go Decision")),
      requirements: text(pick(r,"Key Eligibility / Requirement","Eligibility / Conflict Restrictions")),
      action: text(pick(r,"First Action","Next Action","Gaps / Pending Input")),
      method: text(pick(r,"Submission Method","Submission Mode")), contact: text(pick(r,"Contact / Submission Address")),
      owner: text(pick(r,"Internal Lead Person","Owner")), lastChecked: isoDate(pick(r,"Last Checked")),
      reference: text(pick(r,"Notice Reference","Notice ID")),
    }];
  });
  return { records, skipped: data.length - records.length };
}

export function parseSources(rows, file) {
  const data = tableRows(rows, sourceHeaders);
  if (!data) return null;
  const records = data.flatMap(({ record: r }) => {
    const id = text(pick(r,"Source ID")), name = text(pick(r,"Source Name"));
    if (!id || !name) return [];
    const url = safeLink(pick(r,"URL")), priority = text(pick(r,"Priority"));
    return [{
      id, name, url, priority, family: text(pick(r,"Family")), track: text(pick(r,"Match Track")),
      role: text(pick(r,"Source Role")), lead: text(pick(r,"Lead Class")), reach: text(pick(r,"Geographic Reach")),
      types: text(pick(r,"Notice Types")), focus: text(pick(r,"Focus")), access: text(pick(r,"Access / Submission")),
      plan: text(pick(r,"Collection Plan","Collection Method")), gate: text(pick(r,"Verification Gate")),
      cadence: text(pick(r,"Scan Cadence")) || (priority === "P1" ? "Daily" : priority === "P2" ? "Weekly" : "Monthly"),
      evidence: text(pick(r,"Channel Evidence","Live Check")) || "Not reviewed",
      checked: isoDate(pick(r,"Evidence Date","Last Live Checked")), evidenceUrl: safeLink(pick(r,"Evidence URL")),
      notes: text(pick(r,"Source Notes")), duplicate: text(pick(r,"Canonical / Duplicate")),
      origin: text(pick(r,"Provenance")) || file, owner: text(pick(r,"Review Owner")),
    }];
  });
  return { records, skipped: data.length - records.length };
}

export const trackOf = (type) => {
  if (/both|individual.*(firm|institut)|firm.*individual/i.test(type)) return "Firm + individual";
  if (/grant|implementing partner|ngo/i.test(type)) return "Partnership";
  if (/forecast|pipeline|procurement plan|gpn/i.test(type)) return "Pipeline";
  if (/individual|career|roster|employment/i.test(type)) return "Individual";
  if (/firm|institution/i.test(type)) return "Firm";
  return "Unclassified";
};

export const dhakaDate = (date = new Date()) => dateFmt.format(date);
export const prettyDate = (iso) => iso ? new Intl.DateTimeFormat("en-GB",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}).format(new Date(iso)) : "Not confirmed";
export const prettyTime = (time) => time ? new Intl.DateTimeFormat("en-US",{timeZone:ZONE,hour:"numeric",minute:"2-digit"}).format(new Date("2026-01-01T"+time+":00+06:00")) : "Time unconfirmed";

export function deadline(record, now = new Date()) {
  if (record.track === "Pipeline") return { state:"Pipeline", days:null };
  const days = record.date ? (Date.parse(record.date) - Date.parse(dhakaDate(now))) / DAY : null;
  if (/^(closed|cancelled|canceled|submitted|awarded|lost|dropped|withdrawn)$/i.test(record.status)) return { state:record.status, days };
  if (days === null) return {state:"Date unconfirmed",days};
  if (days < 0 || (days === 0 && record.time && +now >= Date.parse(record.date+"T"+record.time+":00+06:00"))) return {state:"Elapsed",days};
  if (days === 0) return {state:record.time ? "Due today" : "Confirm time today",days};
  return {state:days <= 7 ? "Due in "+days+"d" : "Upcoming",days};
}

export const profiles = [
  { name:"Economics & public policy", person:"Trade, industrial policy, public policy, cost-benefit analysis", firm:"Policy diagnostics, institutional reform and development advisory", words:/\b(econom|trade|industrial|policy|governance|institutional|reform|labour|labor|migration|public sector)/i },
  { name:"Climate & sustainable investment", person:"Climate economics, green transition, ESG and sustainability", firm:"Climate-finance preparation, resilience and sustainable investment", words:/\b(climate|green skills|biodiversity|resilience|circular|sustainable investment|renewable|esg|ecosystem)/i },
  { name:"Evaluation & applied research", person:"Econometrics, welfare analysis, field surveys and impact evaluation", firm:"Baselines, impact assessment, programme evaluation and evidence systems", words:/\b(evaluation|m&e|merl|research|monitoring|survey|baseline|impact assessment|learning and review)/i },
  { name:"Feasibility & development finance", person:"Economic and financial appraisal, costing and education feasibility", firm:"Feasibility, project design, investment readiness and financing", words:/\b(feasibility|costing|cost-benefit|transaction advis|investment|financial advis|financial appraisal|project design)/i },
  { name:"Education, skills & digital governance", person:"Education economics, TVET, labour and technology adoption", firm:"Learning-system assessment, capacity development and digital transformation", words:/\b(education|skills|tvet|youth employment|training|digital|ict readiness|classroom|technology adoption)/i },
];

export function recommend(record, due) {
  const evidence = [record.sector,record.title].join(" ");
  const matches = profiles.filter((p) => p.words.test(evidence));
  const provisional = record.evidence === "Publisher listing only";
  let label;
  if (record.track === "Pipeline") label = "Watch pipeline";
  else if (/elapsed|closed|cancelled|canceled|submitted|awarded|lost|dropped|withdrawn/i.test(due.state)) label = "Archive";
  else if (/^no[ -]?go/i.test(record.decision)) label = "No-Go";
  else if (/partner route|specialist partner|through a qualified/i.test(record.decision+" "+record.action)) label = "Partner route";
  else if (/^low/i.test(record.fit)) label = "Low fit";
  else if (provisional || due.days === null || !record.time || !record.url || record.track === "Unclassified") label = "Verify notice";
  else if (/^direct/i.test(record.fit)) label = "Review first";
  else label = "Check eligibility";
  return { label, matches, action: record.action || (label === "Archive" ? "Retain as history; re-open only against a source amendment." : "Open the issuer notice and verify applicant class, deadline and eligibility.") };
}

export const isActive = (due) => !/^(elapsed|closed|cancelled|canceled|submitted|awarded|lost|dropped|withdrawn|pipeline)$/i.test(due.state);
const ranks = ["Review first","Check eligibility","Verify notice","Partner route","Low fit","No-Go","Watch pipeline","Archive"];
export const rankOf = (label) => ranks.indexOf(label);

export function mergeById(base, records) {
  return [...new Map([...base, ...records].map((r) => [r.id.toUpperCase(), r])).values()];
}

export function identifyDuplicates(records) {
  const duplicates = new Map();
  const groups = new Map();
  for (const r of records) {
    const c2 = channel(r.url)==="BPPA" && /\/details-10721\.html(?:[?#]|$)/.test(r.url)
      && /35\.01\.0000\.080\.14\.002\/C2\.26-69/i.test(r.reference+" "+r.title);
    const key = c2 ? "BPPA|35.01.0000.080.14.002/C2.26-69" :
      r.reference && r.issuer ? [norm(r.issuer),norm(r.reference),r.track].join("|") : "";
    if (key) groups.set(key,[...(groups.get(key)||[]),r]);
  }
  for (const group of groups.values()) if (group.length > 1) {
    group.sort((a,b) => text(b.lastChecked).localeCompare(text(a.lastChecked)) ||
      text(b.requirements).length-text(a.requirements).length || a.id.localeCompare(b.id));
    for (const item of group.slice(1)) duplicates.set(item.id,group[0].id);
  }
  return duplicates;
}

export function scanState(source, review, today = dhakaDate()) {
  if (!review?.date) return "Not scanned";
  const elapsed = (Date.parse(today) - Date.parse(review.date)) / DAY;
  const period = {Daily:1,Weekly:7,Monthly:30}[source.cadence];
  return period && elapsed >= period ? "Review due" : "Reviewed locally";
}

export function matchesQuery(query, ...parts) {
  const hay = norm(parts.flat().join(" "));
  return norm(query).split(" ").every((word) => hay.includes(word));
}

export function toCsv(rows) {
  return rows.map((row) => row.map((v) => {
    const s = text(v);
    return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"','""') + '"';
  }).join(",")).join("\r\n");
}
