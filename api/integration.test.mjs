import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { Pool } from "pg";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

test("staging API authenticates, applies roles, versions writes, and audits changes", { timeout: 90000 }, async (t) => {
  assert.equal(process.env.IP3_DB_TARGET, "staging", "Set IP3_DB_TARGET=staging to run this destructive-cleanup integration test.");
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL is required.");
  const db = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : undefined });
  const subject = `integration-${crypto.randomUUID()}`;
  const { rows: availableOpps } = await db.query("SELECT o.legacy_id FROM opportunities o LEFT JOIN follow_ups f ON f.opportunity_legacy_id=o.legacy_id AND f.imported_key='workspace' WHERE f.id IS NULL ORDER BY o.legacy_id LIMIT 1");
  const { rows: availableSources } = await db.query("SELECT s.id FROM sources s LEFT JOIN source_reviews r ON r.source_id=s.id WHERE r.source_id IS NULL ORDER BY s.id LIMIT 1");
  assert.ok(availableOpps.length, "Need an opportunity without an existing follow-up for isolated test data.");
  assert.ok(availableSources.length, "Need a source without an existing review for isolated test data.");
  const opportunityId = availableOpps[0].legacy_id;
  const sourceId = availableSources[0].id;
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  jwk.kid = "ip3-test-key";
  jwk.alg = "RS256";
  jwk.use = "sig";
  const issuerServer = createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise((resolve, reject) => issuerServer.listen(0, "127.0.0.1", resolve).once("error", reject));
  const issuer = `http://127.0.0.1:${issuerServer.address().port}/`;
  const jwksUrl = `${issuer}.well-known/jwks.json`;
  const apiProbe = createServer();
  await new Promise((resolve, reject) => apiProbe.listen(0, "127.0.0.1", resolve).once("error", reject));
  const apiPort = apiProbe.address().port;
  await new Promise((resolve) => apiProbe.close(resolve));
  const api = spawn(process.execPath, ["api/server.mjs"], {
    cwd: new URL("..", import.meta.url),
    env: { ...process.env, API_HOST: "127.0.0.1", API_PORT: String(apiPort), OIDC_ISSUER: issuer, OIDC_AUDIENCE: "ip3-api-integration-test", OIDC_JWKS_URL: jwksUrl },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  api.stdout.on("data", (chunk) => { logs += chunk; });
  api.stderr.on("data", (chunk) => { logs += chunk; });
  const base = `http://127.0.0.1:${apiPort}`;
  let userInserted = false;
  let createdOpportunity;
  try {
    await db.query("INSERT INTO app_users (subject,email,display_name,role) VALUES ($1,$2,$3,'coordinator')", [subject, `${subject}@test.invalid`, "IP3 API integration test"]);
    userInserted = true;
    let ready = false;
    for (let i = 0; i < 60; i++) {
      if (api.exitCode != null) throw new Error(`API exited: ${logs}`);
      try { if ((await fetch(`${base}/healthz`)).ok) { ready = true; break; } } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(ready, `API failed to become ready: ${logs}`);
    const token = await new SignJWT({ email: `${subject}@test.invalid` }).setProtectedHeader({ alg: "RS256", kid: jwk.kid }).setIssuer(issuer).setAudience("ip3-api-integration-test").setSubject(subject).setIssuedAt().setExpirationTime("5m").sign(privateKey);
    const call = (path, method = "GET", body) => fetch(`${base}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });

    assert.equal((await fetch(`${base}/api/workspace`)).status, 401);
    const workspaceResponse = await call("/api/workspace");
    assert.equal(workspaceResponse.status, 200);
    const workspace = await workspaceResponse.json();
    assert.equal(workspace.data.opportunities.length, 44);
    assert.equal(workspace.data.sources.length, 75);

    const newLead = await call("/api/opportunities", "POST", { title: "Integration test lead", issuer: "IP3 Test Authority", reference: "TEST-001", track: "Individual", sector: "Testing", url: "https://example.org/test", date: "", time: "", rawDeadline: "", action: "Verify official notice" });
    createdOpportunity = await newLead.clone().json();
    assert.equal(newLead.status, 201, JSON.stringify(createdOpportunity));
    assert.match(createdOpportunity.id, /^TEAM-\d{4}-\d{6}$/);

    const endpoint = `/api/follow-ups?opportunityId=${encodeURIComponent(opportunityId)}`;
    const create = await call(endpoint, "PUT", { owner: "QA", dueOn: "2026-12-08", next: "Verify notice", decision: "Go", note: "Test note", saved: true });
    assert.equal(create.status, 200, `id=${opportunityId}; response=${await create.clone().text()}`);
    assert.equal((await create.json()).version, 1);
    const conflict = await call(endpoint, "PUT", { owner: "Stale", expectedVersion: 2 });
    assert.equal(conflict.status, 409);
    const update = await call(endpoint, "PUT", { owner: "QA Lead", dueOn: "2026-12-08", next: "Confirm package", decision: "Need partner", note: "Updated note", saved: true, expectedVersion: 1 });
    assert.equal(update.status, 200);
    assert.equal((await update.json()).version, 2);

    const review = await call(`/api/sources/${sourceId}/review`, "PUT", { reviewedOn: "2026-12-02" });
    assert.equal(review.status, 200, `source=${sourceId}; response=${await review.clone().text()}; api=${logs}`);
    await db.query("UPDATE app_users SET role='viewer' WHERE subject=$1", [subject]);
    assert.equal((await call(endpoint, "PUT", { owner: "Denied", expectedVersion: 2 })).status, 403);
    assert.equal((await call("/api/opportunities", "POST", { title: "Denied", issuer: "Test", url: "https://example.org" })).status, 403);
    await db.query("UPDATE app_users SET role='coordinator' WHERE subject=$1", [subject]);
    const after = await (await call("/api/workspace")).json();
    assert.equal(after.data.opportunities.length, 45);
    assert.ok(after.data.opportunities.some((record) => record.id === createdOpportunity.id));
    assert.equal(after.data.tasks[opportunityId].owner, "QA Lead");
    assert.equal(after.data.tasks[opportunityId].version, 2);
    assert.equal(after.data.tasks[opportunityId].decision, "Need partner");
    assert.equal(after.data.tasks[opportunityId].note, "Updated note");
    assert.equal(after.data.reviews[sourceId].date, "2026-12-02");
    const { rows: audits } = await db.query("SELECT count(*)::int AS count FROM audit_events WHERE actor=$1", [subject]);
    assert.equal(audits[0].count, 4);
  } finally {
    if (api.exitCode == null) api.kill("SIGTERM");
    await new Promise((resolve) => { if (api.exitCode != null) resolve(); else api.once("exit", resolve); });
    if (userInserted) {
      await db.query("DELETE FROM audit_events WHERE actor=$1", [subject]);
      if (createdOpportunity?.id) {
        await db.query("DELETE FROM opportunity_revisions WHERE opportunity_legacy_id=$1", [createdOpportunity.id]);
        await db.query("DELETE FROM opportunities WHERE legacy_id=$1", [createdOpportunity.id]);
      }
      await db.query("DELETE FROM follow_ups WHERE opportunity_legacy_id=$1 AND imported_key='workspace'", [opportunityId]);
      await db.query("DELETE FROM source_reviews WHERE source_id=$1", [sourceId]);
      await db.query("DELETE FROM app_users WHERE subject=$1", [subject]);
    }
    await db.end();
    await new Promise((resolve) => issuerServer.close(resolve));
  }
});
