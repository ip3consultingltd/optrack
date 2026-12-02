import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Pool } from "pg";

if (process.env.IP3_DB_TARGET !== "staging") throw new Error("Refusing verification unless IP3_DB_TARGET=staging.");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
const root = resolve(import.meta.dirname, "..");
const sourcePath = resolve(root, "data/workspace.current.json");
const bytes = await readFile(sourcePath);
const backup = JSON.parse(bytes);
const hash = createHash("sha256").update(bytes).digest("hex");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : undefined });
try {
  const [batch, opportunities, sources, aliases, followUps, reviews] = await Promise.all([
    pool.query("SELECT id FROM migration_batches WHERE source_sha256=$1 AND schema_version=1", [hash]),
    pool.query("SELECT legacy_id,imported_sha256 FROM opportunities"),
    pool.query("SELECT id,imported_sha256 FROM sources"),
    pool.query("SELECT legacy_id,canonical_legacy_id FROM opportunity_aliases"),
    pool.query("SELECT count(*)::int AS count FROM follow_ups"),
    pool.query("SELECT count(*)::int AS count FROM source_reviews")
  ]);
  const digest = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const check = (condition, message) => { if (!condition) throw new Error(`Staging verification failed: ${message}`); };
  const dbOpp = new Map(opportunities.rows.map((row) => [row.legacy_id, row.imported_sha256]));
  const dbSources = new Map(sources.rows.map((row) => [row.id, row.imported_sha256]));
  check(batch.rows.length === 1, "expected one idempotent import batch");
  check(dbOpp.size === backup.data.opportunities.length, "opportunity row count differs");
  check(dbSources.size === backup.data.sources.length, "source row count differs");
  for (const row of backup.data.opportunities) check(dbOpp.get(row.id) === digest(row), `opportunity ${row.id} missing or changed`);
  for (const row of backup.data.sources) check(dbSources.get(row.id) === digest(row), `source ${row.id} missing or changed`);
  check(aliases.rows.length === 1 && aliases.rows[0].legacy_id === "OPP-2026-010" && aliases.rows[0].canonical_legacy_id === "OPP-2026-039", "known duplicate relationship missing or changed");
  check(followUps.rows[0].count === Object.keys(backup.data.tasks).length, "follow-up count differs");
  check(reviews.rows[0].count === Object.keys(backup.data.reviews).length, "source review count differs");
  console.log(`Verified staging: ${dbOpp.size} opportunities, ${dbSources.size} sources, ${aliases.rows.length} alias, ${followUps.rows[0].count} follow-ups, ${reviews.rows[0].count} source reviews; field hashes match.`);
} finally {
  await pool.end();
}
