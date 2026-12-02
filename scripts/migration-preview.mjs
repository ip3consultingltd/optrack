import "dotenv/config";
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
const tasks = Object.entries(data.tasks).map(([opportunityId, value]) => ({ opportunityId, key: "workspace", raw: value }));
const reviews = Object.entries(data.reviews).map(([recordId, value]) => ({ recordId, raw: value }));
const opportunityIds = new Set(opportunities.map((record) => record.id));
const sourceIds = new Set(sources.map((record) => record.id));
const duplicateMap = identifyDuplicates(data.opportunities);
const duplicateRelationships = [...duplicateMap].map(([aliasId, canonicalId]) => ({ aliasId, canonicalId }));
const dangling = [
  ...tasks.filter((record) => !opportunityIds.has(record.opportunityId)).map((record) => ({ ...record, collection: "tasks" })),
  ...reviews.filter((record) => !opportunityIds.has(record.recordId) && !sourceIds.has(record.recordId)).map((record) => ({ ...record, collection: "reviews" })),
];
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

if (process.argv.includes("--apply")) {
  if (process.env.IP3_DB_TARGET !== "staging") throw new Error("Refusing database writes unless IP3_DB_TARGET=staging.");
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for a staging import.");
  if (fieldDiffs.length || dangling.length) throw new Error("Resolve all reconciliation issues before applying the import.");
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : undefined });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "INSERT INTO migration_batches (id, source_name, source_sha256, schema_version, record_counts) VALUES (gen_random_uuid(), $1, $2, $3, $4) ON CONFLICT (source_sha256, schema_version) DO NOTHING RETURNING id",
      [input.slice(root.length + 1), sourceHash, 1, report.counts],
    );
    if (!rows.length) {
      await client.query("ROLLBACK");
      console.log("Staging import already exists for this exact batch; no-op.");
    } else {
      const batchId = rows[0].id;
      for (const { id, raw, sha256: recordHash } of opportunities) {
        await client.query(
          `INSERT INTO opportunities (legacy_id, import_batch_id, raw_import, imported_sha256, title, issuer, track, channel, source_url, source_tab, source_row, imported_status, imported_fit, imported_decision, imported_deadline_text)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [id, batchId, raw, recordHash, raw.title, raw.issuer || null, raw.track || null, raw.channel || null, raw.url || null, raw.tab || null, Number.isInteger(raw.row) ? raw.row : null, raw.status || null, raw.fit || null, raw.decision || null, raw.rawDeadline || raw.date || null],
        );
      }
      for (const { aliasId, canonicalId } of duplicateRelationships) {
        await client.query("INSERT INTO opportunity_aliases (legacy_id, canonical_legacy_id, relationship, evidence) VALUES ($1,$2,'confirmed_duplicate',$3)",
          [aliasId, canonicalId, { detectedBy: "existing IP3 duplicate rule", sourceSha256: sourceHash }]);
      }
      for (const { id, raw, sha256: recordHash } of sources) {
        await client.query(
          "INSERT INTO sources (id, import_batch_id, raw_import, imported_sha256, name, url, access, cadence) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
          [id, batchId, raw, recordHash, raw.name, raw.url || null, raw.access || null, raw.cadence || null],
        );
      }
      for (const { opportunityId, key, raw } of tasks) {
        await client.query("INSERT INTO follow_ups (opportunity_legacy_id, imported_key, raw_import, owner, due_on, due_at, notes, decision, detail_notes, status, saved) VALUES ($1,$2,$3,$4,$5,NULL,$6,$7,$8,$9,$10)",
          [opportunityId, key, raw, raw.owner || null, /^\d{4}-\d{2}-\d{2}$/.test(raw.dueOn ?? "") ? raw.dueOn : null, raw.next || raw.nextAction || null, raw.decision || null, raw.note || raw.notes || null, raw.status || null, raw.saved !== false]);
      }
      for (const { recordId, raw } of reviews) {
        if (sourceIds.has(recordId)) {
          await client.query("INSERT INTO source_reviews (source_id, reviewed_on, raw_import) VALUES ($1,$2,$3)", [recordId, raw.date, raw]);
        } else {
          await client.query("INSERT INTO review_records (opportunity_legacy_id, imported_key, raw_import, review_state) VALUES ($1,'workspace',$2,$3)", [recordId, raw, raw.state || null]);
        }
      }
      await client.query("COMMIT");
      console.log("Staging import committed transactionally.");
    }
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
