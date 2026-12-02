import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import readExcel from "read-excel-file/node";
import { mergeById, parseOpportunities, parseSources } from "../src/model.js";
import { researched } from "../src/research.js";
import { asBackup, makeWorkspace, parseBackup } from "../src/workspace.js";

const root = resolve(import.meta.dirname, "..");
const trackerName = "Bangladesh_Opportunity_Scan_Dashboard_2026-11-15.xlsx";
const inputRegistryName = "Bangladesh_Source_Registry_v1_2026-11-22.xlsx";
const registryName = "IP3_Bangladesh_Source_Registry_v1.xlsx";
const trackerFile = "data/inputs/" + trackerName;
const inventoryFile = "data/inputs/" + inputRegistryName;
const registryFile = "data/reference/" + registryName;
const snapshotFile = "src/snapshot.json";
const seedFile = "data/workspace.seed.json";
const rawInventoryFile = "data/inputs/source-inventory.json";
const manifestFile = "data/sha256.json";
const full = (name) => resolve(root, name);
const json = (name) => readFile(full(name), "utf8").then(JSON.parse);
const writeJson = (name, value) => writeFile(full(name), JSON.stringify(value, null, 2) + "\n");
const check = (test, message) => { if (!test) throw Error(message); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const normalizeCells = (rows) => rows.map((row) => row.map((v) =>
  v instanceof Date ? (v.getTime() - Date.UTC(1899, 11, 30)) / 86400000 : v));

async function readTab(file, tab) {
  const workbook = await readExcel(full(file));
  const sheet = workbook.find((entry) => entry.sheet === tab);
  check(sheet, `Missing '${tab}' in ${file}`);
  return normalizeCells(sheet.data);
}

async function sourceFiles() {
  const opportunityRows = await readTab(trackerFile, "Opportunity Tracker");
  const registryRows = await readTab(registryFile, "Source Registry");
  const inventory = await readTab(inventoryFile, "Source Registry");
  const raw = await readTab(registryFile, "Inventory Original");
  const suppliedIds = new Set(inventory.slice(1).map((row) => row[0]));
  const registryById = new Map(registryRows.slice(1).map((row) => [row[0], row]));
  const padded = (row) => Array.from({length:23}, (_, i) => row[i] ?? null);
  check(suppliedIds.size === inventory.length - 1, "Duplicate or missing source IDs in the original inventory.");
  check(same(padded(inventory[0]),padded(registryRows[0])), "The published registry changed the original field names.");
  for (const row of inventory.slice(1)) {
    const published = registryById.get(row[0]);
    check(published && same(padded(row),padded(published)), `Original inventory values changed: ${row[0]}`);
  }
  check(raw.length === inventory.length, "Original pasted inventory count mismatch.");
  const originalUrls = inventory.slice(1).map((row) => row[2]);
  check(same(raw.slice(1).map((row) => row[1]),originalUrls), "Original pasted inventory URL/order mismatch.");
  return {snapshot:{trackerName,registryName,opportunityRows,registryRows},raw};
}

function getWorkspace(snapshot) {
  const opportunities = parseOpportunities(snapshot.opportunityRows,snapshot.trackerName)?.records;
  const sources = parseSources(snapshot.registryRows,snapshot.registryName)?.records;
  check(opportunities?.length && sources?.length, "No opportunities or sources parsed.");
  return makeWorkspace(mergeById(opportunities,researched),sources);
}

const files = [trackerFile,inventoryFile,registryFile,snapshotFile,seedFile,rawInventoryFile];
async function hashes() {
  return Object.fromEntries(await Promise.all(files.map(async (name) => [
    name,createHash("sha256").update(await readFile(full(name))).digest("hex"),
  ])));
}

const mode = process.argv[2];
if (mode === "refresh") {
  const {snapshot,raw} = await sourceFiles();
  await writeJson(snapshotFile,snapshot);
  await writeJson(rawInventoryFile,raw);
  const workspace = getWorkspace(snapshot);
  await writeJson(seedFile,asBackup(workspace));
  await writeJson(manifestFile,await hashes());
  console.log(`Refreshed seed: ${workspace.opportunities.length} opportunities, ${workspace.sources.length} sources.`);
} else if (mode === "preserve") {
  const {raw} = await sourceFiles();
  await writeJson(rawInventoryFile,raw);
  const workspace = getWorkspace(await json(snapshotFile));
  await writeJson(seedFile,asBackup(workspace));
  await writeJson(manifestFile,await hashes());
  console.log(`Packaged original snapshot: ${workspace.opportunities.length} opportunities, ${workspace.sources.length} sources.`);
} else if (mode === "verify") {
  const {snapshot,raw} = await sourceFiles();
  const packaged = getWorkspace(await json(snapshotFile));
  const current = getWorkspace(snapshot);
  const ignorePosition = ({row, ...r}) => r;
  check(same(packaged.opportunities.map(ignorePosition),current.opportunities.map(ignorePosition)),
    "Packaged opportunity seed differs from the workbook import.");
  check(same(packaged.sources,current.sources),"Packaged source seed differs from the registry.");
  check(same(raw,await json(rawInventoryFile)),"Packaged pasted inventory differs from the original tab.");
  check(same(parseBackup(await readFile(full(seedFile),"utf8")),packaged),"Workspace seed differs from the packaged data.");
  check(same(await hashes(),await json(manifestFile)),"Delivered file hashes changed.");
  console.log(`Verified original cells, hashes and workspace: ${packaged.opportunities.length} opportunities and ${packaged.sources.length} sources.`);
} else {
  throw Error("Usage: node scripts/data.mjs <verify|refresh|preserve>");
}
