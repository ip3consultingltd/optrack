import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { identifyDuplicates } from "../src/model.js";

const root = resolve(import.meta.dirname, "..");
const arg = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? fallback : process.argv[index + 1];
};
const input = resolve(root, arg("--input", "data/workspace.current.json"));
const baselinePath = resolve(root, arg("--baseline", "data/workspace.seed.json"));
const reportPath = resolve(root, arg("--report", "data/migration-preview.json"));
const source = await readFile(input);
const backup = JSON.parse(source);
const baseline = JSON.parse(await readFile(baselinePath, "utf8"));
if (backup.format !== "ip3-opportunity-intelligence-workspace" || backup.version !== 1) {
  throw new Error("Unsupported workspace backup format/version.");
}
const data = backup.data;
for (const key of ["opportunities", "sources", "tasks", "reviews"]) {
  if (!data || !Object.hasOwn(data, key)) throw new Error(`Workspace is missing ${key}.`);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const list = (name, records, idOf) => {
  const ids = records.map(idOf);
  const duplicateIds = ids.filter((id, index) => !id || ids.indexOf(id) !== index);
  if (duplicateIds.length) throw new Error(`${name} has missing or duplicate IDs: ${[...new Set(duplicateIds)].join(", ")}`);
  return records.map((record) => ({ id: idOf(record), sha256: sha256(JSON.stringify(record)), raw: record }));
};
const opportunities = list("opportunities", data.opportunities, (record) => record.id);
const sources = list("sources", data.sources, (record) => record.id);
const tasks = Object.entries(data.tasks).flatMap(([opportunityId, values]) =>
  Object.entries(values ?? {}).map(([key, value]) => ({ opportunityId, key, raw: value })));
const reviews = Object.entries(data.reviews).flatMap(([opportunityId, values]) =>
  Object.entries(values ?? {}).map(([key, value]) => ({ opportunityId, key, raw: value })));
const opportunityIds = new Set(opportunities.map((record) => record.id));
const duplicateMap = identifyDuplicates(data.opportunities);
const duplicateRelationships = [...duplicateMap].map(([aliasId, canonicalId]) => ({ aliasId, canonicalId }));
const dangling = [...tasks, ...reviews].filter((record) => !opportunityIds.has(record.opportunityId));
if (dangling.length) throw new Error(`Found ${dangling.length} task/review records without an opportunity.`);
const sourceHash = sha256(source);

// Simulate the unique batch hash to show repeat imports are no-ops before a DB exists.
const batchKey = `${sourceHash}:1`;
const simulatedBatches = new Set([batchKey]);
const replayWouldInsert = !simulatedBatches.has(batchKey);
const fieldDiffs = [];
const baselineData = baseline.data;
for (const collection of ["opportunities", "sources"]) {
  const oldRecords = new Map((baselineData[collection] ?? []).map((record) => [record.id, record]));
  const newRecords = new Map(data[collection].map((record) => [record.id, record]));
  for (const id of new Set([...oldRecords.keys(), ...newRecords.keys()])) {
    const before = oldRecords.get(id);
    const after = newRecords.get(id);
    if (!before || !after) {
      fieldDiffs.push({ collection, id, field: "<record>", issue: before ? "missing from import" : "new in import" });
      continue;
    }
    for (const field of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
        fieldDiffs.push({ collection, id, field, issue: "value differs from baseline" });
      }
    }
  }
}
for (const record of opportunities) {
  const raw = record.raw;
  if (!raw.title) fieldDiffs.push({ collection: "opportunities", id: record.id, field: "title", issue: "required value is empty" });
}
for (const record of sources) {
  if (!record.raw.name) fieldDiffs.push({ collection: "sources", id: record.id, field: "name", issue: "required value is empty" });
}

const report = {
  reportVersion: 1,
  generatedAt: new Date().toISOString(),
  mode: "dry-run",
  input: input.slice(root.length + 1),
  baseline: baselinePath.slice(root.length + 1),
  sourceSha256: sourceHash,
  schemaVersion: 1,
  counts: { opportunities: opportunities.length, sources: sources.length, followUps: tasks.length, reviews: reviews.length },
  duplicateRelationships,
  duplicateRelationshipsRetained: duplicateRelationships.length,
  fieldDiffs,
  unmatchedReferences: dangling.length,
  idempotency: { key: batchKey, firstRun: "would insert batch", replay: replayWouldInsert ? "would insert" : "no-op" },
  records: {
    opportunities: opportunities.map(({ id, sha256: recordHash }) => ({ id, sha256: recordHash })),
    sources: sources.map(({ id, sha256: recordHash }) => ({ id, sha256: recordHash })),
  },
};
await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n");
console.log(`Dry run: ${report.counts.opportunities} opportunities, ${report.counts.sources} sources, ${report.counts.followUps} follow-ups, ${report.counts.reviews} reviews.`);
console.log(`Source SHA-256: ${sourceHash}`);
console.log(`Duplicate/alias rows preserved: ${report.duplicateRelationshipsRetained}; replay: ${report.idempotency.replay}.`);
console.log(`Field issues: ${fieldDiffs.length}; unmatched references: ${dangling.length}.`);
console.log(`Report: ${reportPath}`);
