import { clockTime, isoDate, mergeById } from "./model.js";

export const STORAGE_KEY = "ip3-opportunity-intelligence-v1";
export const BACKUP_LIMIT = 5 * 1024 * 1024;
const BACKUP_FORMAT = "ip3-opportunity-intelligence-workspace";

export function makeWorkspace(opportunities, sources) {
  return { opportunities:mergeById([],opportunities), sources:mergeById([],sources), tasks:{}, reviews:{} };
}

const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);
const validDate = (value) => value == null || value === "" || (typeof value === "string" && isoDate(value) === value);
const validTime = (value) => value == null || value === "" || (typeof value === "string" && clockTime(value) === value);
const textFields = (value, booleanField) => isObject(value) && Object.entries(value).every(([k,v])=>
  k === booleanField || k === "saved" ? typeof v==="boolean" : k === "version" ? Number.isInteger(v) && v > 0 : typeof v==="string"
);
const recordList = (value, label) => Array.isArray(value) && value.every((r)=>
  isObject(r) && typeof r.id === "string" && r.id && typeof r[label] === "string" && r[label]
  && Object.entries(r).every(([k,v])=>k==="row" ? Number.isInteger(v) : typeof v==="string")
  && validDate(r.date) && validDate(r.lastChecked) && validDate(r.checked) && validTime(r.time)
);

export function parseWorkspace(value) {
  if (!isObject(value) || !recordList(value.opportunities,"title") || !recordList(value.sources,"name")
    || !isObject(value.tasks) || !Object.values(value.tasks).every((r)=>textFields(r,"saved") && validDate(r.dueOn))
    || !isObject(value.reviews) || !Object.values(value.reviews).every((r)=>textFields(r) && validDate(r.date))) {
    throw Error("This is not a valid IP3 workspace.");
  }
  return {
    opportunities:mergeById([],value.opportunities), sources:mergeById([],value.sources),
    tasks:value.tasks, reviews:value.reviews,
  };
}

export function asBackup(data, now = new Date()) {
  return {format:BACKUP_FORMAT,version:1,exportedAt:now.toISOString(),data:parseWorkspace(data)};
}

export function parseBackup(raw) {
  let value;
  try { value = JSON.parse(raw.replace(/^\uFEFF/,"")); } catch { throw Error("The backup is not valid JSON."); }
  if (value?.format !== BACKUP_FORMAT || value.version !== 1) throw Error("Choose an IP3 Workspace Backup v1 JSON file.");
  return parseWorkspace(value.data);
}
