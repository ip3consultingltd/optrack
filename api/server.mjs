import "dotenv/config";
import { createServer } from "node:http";
import { Pool } from "pg";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { channel, clockTime, isoDate, safeLink } from "../src/model.js";
import { validateFollowUp } from "./validation.js";

const required = ["DATABASE_URL", "OIDC_ISSUER", "OIDC_AUDIENCE", "OIDC_JWKS_URL"];
for (const key of required) if (!process.env[key]) throw new Error(`${key} is required; refusing to start an unauthenticated API.`);
const issuerUrl = new URL(process.env.OIDC_ISSUER);
const jwksUrl = new URL(process.env.OIDC_JWKS_URL);
const localIdentity = process.env.IP3_DB_TARGET === "staging" && ["127.0.0.1", "localhost", "::1"].includes(issuerUrl.hostname) && ["127.0.0.1", "localhost", "::1"].includes(jwksUrl.hostname);
if (!localIdentity && (issuerUrl.protocol !== "https:" || jwksUrl.protocol !== "https:")) throw new Error("OIDC issuer and JWKS URLs must use HTTPS outside local staging.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : undefined });
const jwks = createRemoteJWKSet(jwksUrl);
const host = process.env.API_HOST || "127.0.0.1";
const port = Number(process.env.API_PORT || 5190);
const maxBodyBytes = 32 * 1024;
const allowedRoles = {
  "GET /api/workspace": ["viewer", "coordinator", "reviewer", "admin"],
  "POST /api/opportunities": ["coordinator", "reviewer", "admin"],
  "PUT /api/follow-ups": ["coordinator", "reviewer", "admin"],
  "PUT /api/sources/:id/review": ["coordinator", "reviewer", "admin"],
};
const send = (res, status, value) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(value));
};
const sqlDate = (value) => String(value || "").slice(0, 10);
async function readJson(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > maxBodyBytes) throw Object.assign(new Error("Request too large"), { status: 413 });
  }
  try { return JSON.parse(body || "{}"); }
  catch { throw Object.assign(new Error("Malformed JSON"), { status: 400 }); }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (req.method === "GET" && url.pathname === "/healthz") {
      await pool.query("SELECT 1");
      return send(res, 200, { status: "ok" });
    }
    const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return send(res, 401, { error: "Authentication required" });
    const { payload } = await jwtVerify(token, jwks, { issuer: process.env.OIDC_ISSUER, audience: process.env.OIDC_AUDIENCE, algorithms: ["RS256", "ES256"] });
    if (typeof payload.sub !== "string") return send(res, 401, { error: "Invalid identity token" });
    const { rows: userRows } = await pool.query("SELECT subject,email,display_name,role FROM app_users WHERE subject=$1 AND active=true", [payload.sub]);
    const user = userRows[0];
    if (!user) return send(res, 403, { error: "Account is not provisioned for this workspace" });

    if (req.method === "GET" && url.pathname === "/api/workspace") {
      if (!allowedRoles["GET /api/workspace"].includes(user.role)) return send(res, 403, { error: "Insufficient role" });
      const [opps, sources, tasks, reviews] = await Promise.all([
        pool.query("SELECT raw_import FROM opportunities ORDER BY legacy_id"),
        pool.query("SELECT raw_import FROM sources ORDER BY id"),
        pool.query("SELECT opportunity_legacy_id,owner,due_on::text AS due_on,notes,decision,detail_notes,status,saved,row_version FROM follow_ups WHERE imported_key='workspace'"),
        pool.query("SELECT source_id,reviewed_on::text AS reviewed_on FROM source_reviews"),
      ]);
      return send(res, 200, {
        format: "ip3-opportunity-intelligence-workspace",
        version: 1,
        data: {
          opportunities: opps.rows.map((row) => row.raw_import),
          sources: sources.rows.map((row) => row.raw_import),
          tasks: Object.fromEntries(tasks.rows.map((row) => [row.opportunity_legacy_id, { owner: row.owner || "", dueOn: sqlDate(row.due_on), next: row.notes || "", decision: row.decision || "", note: row.detail_notes || "", status: row.status || "", version: row.row_version, saved: row.saved }])),
          reviews: Object.fromEntries(reviews.rows.map((row) => [row.source_id, { date: sqlDate(row.reviewed_on) }])),
        },
      });
    }

    if (req.method === "POST" && url.pathname === "/api/opportunities") {
      if (!allowedRoles["POST /api/opportunities"].includes(user.role)) return send(res, 403, { error: "Insufficient role" });
      const body = await readJson(req);
      const fields = ["title", "issuer", "reference", "track", "sector", "date", "time", "url", "rawDeadline", "action"];
      if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !fields.includes(key))) return send(res, 400, { error: "Unsupported opportunity fields" });
      for (const field of fields) if (body[field] != null && (typeof body[field] !== "string" || body[field].length > (field === "url" ? 2048 : 1000))) return send(res, 400, { error: `Invalid ${field}` });
      const requiredText = (field) => typeof body[field] === "string" && body[field].trim();
      const sourceUrl = safeLink(body.url);
      if (!requiredText("title") || !requiredText("issuer") || !sourceUrl) return send(res, 400, { error: "Title, issuer, and a valid HTTPS source URL are required" });
      const tracks = ["Firm", "Individual", "Firm + individual", "Partnership", "Pipeline", "Unclassified"];
      const track = tracks.includes(body.track) ? body.track : "Unclassified";
      const date = body.date || "";
      const time = body.time || "";
      if (date && isoDate(date) !== date) return send(res, 400, { error: "Deadline date must be a valid YYYY-MM-DD date" });
      if (time && clockTime(time) !== time) return send(res, 400, { error: "Deadline time must be a valid HH:MM time" });
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rows: sequence } = await client.query("SELECT nextval('team_opportunity_number_seq') AS id");
        const year = new Intl.DateTimeFormat("en", { timeZone: "Asia/Dhaka", year: "numeric" }).format(new Date());
        const id = `TEAM-${year}-${String(sequence[0].id).padStart(6, "0")}`;
        const record = {
          id, title: body.title.trim(), type: track, track, url: sourceUrl, channel: channel(sourceUrl), origin: "Team intake", tab: "Team API",
          sector: body.sector?.trim() || "", issuer: body.issuer.trim(), location: "", publication: "", date, time, rawDeadline: body.rawDeadline?.trim() || "",
          status: "Identified", fit: "", decision: "", requirements: "", action: body.action?.trim() || "", method: "", contact: "", owner: "", lastChecked: "", reference: body.reference?.trim() || "",
        };
        await client.query("INSERT INTO opportunities (legacy_id,raw_import,imported_sha256,title,issuer,track,channel,source_url,source_tab,imported_status,imported_fit,imported_decision,imported_deadline_text) VALUES ($1,$2,'team-intake',$3,$4,$5,$6,$7,'Team API','Identified','','',$8)",
          [id, record, record.title, record.issuer, record.track, record.channel, record.url, record.rawDeadline || null]);
        await client.query("INSERT INTO opportunity_revisions (opportunity_legacy_id,actor,row_version,before_value,after_value,reason) VALUES ($1,$2,1,'{}'::jsonb,$3,'team intake')", [id, user.subject, record]);
        await client.query("INSERT INTO audit_events (actor,action,entity_type,entity_key,after_value) VALUES ($1,'opportunity.created','opportunity',$2,$3)", [user.subject, id, record]);
        await client.query("COMMIT");
        return send(res, 201, record);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally { client.release(); }
    }

    const followUpMatch = req.method === "PUT" && url.pathname === "/api/follow-ups";
    if (followUpMatch) {
      if (!allowedRoles["PUT /api/follow-ups"].includes(user.role)) return send(res, 403, { error: "Insufficient role" });
      const legacyId = url.searchParams.get("opportunityId") || "";
      if (!legacyId || legacyId.length > 200) return send(res, 400, { error: "opportunityId is required" });
      const body = await readJson(req);
      validateFollowUp(body);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rows: existing } = await client.query("SELECT *,due_on::text AS due_on_text FROM follow_ups WHERE opportunity_legacy_id=$1 AND imported_key='workspace' FOR UPDATE", [legacyId]);
        const old = existing[0];
        if (!old && body.expectedVersion != null) {
          await client.query("ROLLBACK");
          return send(res, 409, { error: "This follow-up changed or was removed; reload before editing." });
        }
        if (old && body.expectedVersion !== old.row_version) {
          await client.query("ROLLBACK");
          return send(res, 409, { error: "This follow-up changed elsewhere; reload and compare before saving.", currentVersion: old.row_version });
        }
        const { rows: opportunity } = await client.query("SELECT 1 FROM opportunities WHERE legacy_id=$1", [legacyId]);
        if (!opportunity.length) {
          await client.query("ROLLBACK");
          return send(res, 404, { error: "Opportunity not found" });
        }
        const current = { owner: body.owner ?? old?.owner ?? "", dueOn: body.dueOn ?? sqlDate(old?.due_on_text), next: body.next ?? old?.notes ?? "", decision: body.decision ?? old?.decision ?? "", note: body.note ?? old?.detail_notes ?? "", status: body.status ?? old?.status ?? "", saved: body.saved ?? old?.saved ?? true };
        let version;
        if (old) {
          version = old.row_version + 1;
          await client.query("UPDATE follow_ups SET raw_import=$3, owner=$4, due_on=$5, notes=$6, decision=$7, detail_notes=$8, status=$9, saved=$10, row_version=$11 WHERE opportunity_legacy_id=$1 AND imported_key=$2",
            [legacyId, "workspace", current, current.owner || null, current.dueOn || null, current.next || null, current.decision || null, current.note || null, current.status || null, current.saved, version]);
        } else {
          version = 1;
          await client.query("INSERT INTO follow_ups (opportunity_legacy_id,imported_key,raw_import,owner,due_on,notes,decision,detail_notes,status,saved,row_version) VALUES ($1,'workspace',$2,$3,$4,$5,$6,$7,$8,$9,$10)",
            [legacyId, current, current.owner || null, current.dueOn || null, current.next || null, current.decision || null, current.note || null, current.status || null, current.saved, version]);
        }
        await client.query("INSERT INTO audit_events (actor,action,entity_type,entity_key,before_value,after_value) VALUES ($1,$2,'follow_up',$3,$4,$5)",
          [user.subject, old ? "follow_up.updated" : "follow_up.created", legacyId, old?.raw_import || null, current]);
        await client.query("COMMIT");
        return send(res, 200, { ...current, version });
      } catch (error) {
        await client.query("ROLLBACK");
        if (error.code === "23505") return send(res, 409, { error: "A concurrent follow-up was created; reload before saving." });
        throw error;
      } finally { client.release(); }
    }

    const sourceReviewMatch = req.method === "PUT" && url.pathname.match(/^\/api\/sources\/([^/]+)\/review$/);
    if (sourceReviewMatch) {
      if (!allowedRoles["PUT /api/sources/:id/review"].includes(user.role)) return send(res, 403, { error: "Insufficient role" });
      const sourceId = decodeURIComponent(sourceReviewMatch[1]);
      const body = await readJson(req);
      const reviewedOn = body?.reviewedOn;
      if (Object.keys(body ?? {}).some((key) => key !== "reviewedOn") || typeof reviewedOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(reviewedOn)) {
        return send(res, 400, { error: "reviewedOn must be an explicit YYYY-MM-DD date" });
      }
      try { validateFollowUp({ dueOn: reviewedOn }); }
      catch { return send(res, 400, { error: "reviewedOn must be a valid calendar date" }); }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const { rows: sourceRows } = await client.query("SELECT 1 FROM sources WHERE id=$1", [sourceId]);
        if (!sourceRows.length) {
          await client.query("ROLLBACK");
          return send(res, 404, { error: "Source not found" });
        }
        const { rows: previous } = await client.query("SELECT reviewed_on FROM source_reviews WHERE source_id=$1 FOR UPDATE", [sourceId]);
        await client.query("INSERT INTO source_reviews (source_id,reviewed_on,raw_import) VALUES ($1,$2,$3) ON CONFLICT (source_id) DO UPDATE SET reviewed_on=excluded.reviewed_on,raw_import=excluded.raw_import,imported_at=now()",
          [sourceId, reviewedOn, { date: reviewedOn, recordedBy: user.subject }]);
        await client.query("INSERT INTO audit_events (actor,action,entity_type,entity_key,before_value,after_value) VALUES ($1,'source_review.recorded','source_review',$2,$3,$4)",
          [user.subject, sourceId, previous[0] ? JSON.stringify(previous[0].reviewed_on) : null, JSON.stringify(reviewedOn)]);
        await client.query("COMMIT");
        return send(res, 200, { sourceId, date: reviewedOn });
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally { client.release(); }
    }
    return send(res, 404, { error: "Not found" });
  } catch (error) {
    const status = error.status || (/^ERR_(JWT|JWS|JWKS)/.test(error.code || "") ? 401 : 500);
    if (status >= 500) console.error("API request failed:", error.message);
    return send(res, status, { error: status >= 500 ? "Internal server error" : error.message });
  }
});

server.listen(port, host, () => console.log(`IP3 API listening at http://${host}:${port}`));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, async () => {
  server.close();
  await pool.end();
  process.exit(0);
});
