import test from "node:test";
import assert from "node:assert/strict";
import { readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const report = resolve(root, "data/migration-preview.test-output.json");
test("migration preview reconciles baseline and remains replay-safe", async () => {
  const run = spawnSync(process.execPath, ["scripts/migration-preview.mjs", "--report", report], { cwd: root, encoding: "utf8" });
  try {
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const result = JSON.parse(await readFile(report, "utf8"));
    assert.equal(result.counts.opportunities, 44);
    assert.equal(result.counts.sources, 75);
    assert.equal(result.fieldDiffs.length, 0);
    assert.equal(result.unmatchedReferences, 0);
    assert.ok(result.duplicateRelationshipsRetained >= 1);
    assert.equal(result.idempotency.replay, "no-op");
  } finally {
    await rm(report, { force: true });
  }
});

test("apply mode refuses to write unless staging is explicitly selected", async () => {
  const run = spawnSync(process.execPath, ["scripts/migration-preview.mjs", "--apply", "--report", report], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, IP3_DB_TARGET: "", DATABASE_URL: "" },
  });
  try {
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /IP3_DB_TARGET=staging/);
  } finally {
    await rm(report, { force: true });
  }
});
