# Developer Handoff

## Start here

This is the standalone IP3 Opportunity Intelligence project. The prebuilt app runs with only Node.js 22 or newer. The React development workflow uses the locked npm dependencies.

```powershell
Set-Location -LiteralPath 'I:\OPPORTUNITY TRACKER'
node serve.mjs
```

Open http://127.0.0.1:5188/. Use the same address and browser profile to keep that browser's local state. For a clean development session, use a separate port and restore a workspace JSON backup when appropriate.

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd test
npm.cmd run data:verify
npm.cmd run build
```

The browser suite uses installed Google Chrome, a local server and isolated test browser contexts; it does not touch the user's browser profile. With the production server running, use `npm.cmd run test:browser`. For a different port set `$env:IP3_BASE='http://127.0.0.1:5190/'` before the command. Generated screenshots go to `verification/.generated/`.

## Folder map

| Path | Contents |
| --- | --- |
| `src/` | React dashboard, styles, import/triage rules, fit and research inputs, backup schema, tests, and bundled snapshot |
| `public/`, `index.html`, `dist/` | Source assets, HTML entry, and prebuilt runnable release |
| `data/inputs/` | Byte-for-byte copies of the supplied tracker and source workbooks; structured copy of the original pasted inventory |
| `data/reference/` | Separate, dashboard-ready Source Registry v1 workbook |
| `data/workspace.seed.json` | Complete baseline workspace: 44 opportunities (40 workbook rows and four researched leads), 75 sources (71 supplied and four researched), empty local follow-ups and scans |
| `data/workspace.current.json` | Export taken directly from the active dashboard on 22 Nov 2026; validated against the app schema and identical in content to the seed at handoff |
| `data/sha256.json` | SHA-256 fingerprints for the workbook, seed, and inventory files |
| `scripts/data.mjs` | Portable workbook-to-snapshot refresh, reconciliation, and integrity verification |
| `db/migrations/001_initial_schema.sql` | Initial additive PostgreSQL schema for shared records, evidence, deadline review, scans, and audit history |
| `scripts/migration-preview.mjs` | Read-only migration preview with source hash, record IDs, field-level comparison, and replay check |
| `verification/` | End-to-end browser tests and reference screenshots |
| `legacy/` | Earlier Google Sheets/App Script code, templates, workbook/SOP/folder artifacts, and the authoring scripts |

## Data and ownership

- There is no SQL database, backend API, Google Sheets sync, scheduled scanner, or connected email account. The original spreadsheets are read-only inputs; nothing writes back to them.
- The React app starts from `src/snapshot.json` and the researched leads in `src/research.js`. The live workspace in a user session is held in browser localStorage under `ip3-opportunity-intelligence-v1`: `opportunities` and `sources` arrays, plus `tasks` and `reviews` objects keyed by record ID.
- **Workspace backup** exports a versioned JSON file with all four collections. Import previews the counts and requires an explicit replacement. A developer can restore `data/workspace.seed.json` for the original dataset or a user's exported backup to continue their work. User backups can contain internal notes; share them only with authorized staff.
- To refresh the bundled data, review the input/reference workbooks and run `npm.cmd run data:refresh` before rebuilding. It writes a new snapshot, seed and manifest, not the workbooks. The registry checks require that the original 23 supplied columns still reconcile. A fresh build does not replace an existing browser workspace.
- Triage and duplicate rules are in `src/model.js`. Keep imported status separate from calculated Dhaka deadline state and analyst decisions. Verify issuer evidence, amendments, and eligibility before proceeding with a bid.

## Shared database migration starter

Run `npm.cmd run db:import:preview` to compare `data/workspace.current.json` with the frozen seed and generate `data/migration-preview.json`. The preview shows 44 opportunities, 75 sources, zero field differences, zero dangling task/review references, the retained `OPP-2026-010` / `OPP-2026-039` duplicate relationship, and a replay no-op. Preview mode performs no database writes.

For local staging, copy `.env.example` to `.env`, set a unique password, start Docker Desktop, then run `docker compose up -d db`. Run `npm.cmd run db:migrate:staging`, followed by `npm.cmd run db:import:staging` and `npm.cmd run db:verify:staging`. Scripts load `.env`; write commands refuse unless `IP3_DB_TARGET=staging`. The importer runs transactionally and deduplicates by source file hash and schema version. Never use a production connection string with these commands.

The API can be started with `npm.cmd run start:api` after setting `OIDC_ISSUER`, `OIDC_AUDIENCE`, and `OIDC_JWKS_URL` in `.env`; it deliberately refuses to start without all identity settings and requires HTTPS identity endpoints except in explicit local staging. The browser uses Authorization Code + PKCE; register the site root as its redirect URI and configure the issued access token's audience to match `OIDC_AUDIENCE`. Add invited identities to `app_users` with the minimum role. In team mode the dashboard reads shared records, supports role-checked lead intake, writes versioned follow-ups, and records manual source checks; API audit events are written in the same transaction.

The database, schema and API are still a staging implementation, not a deployed team service. Team mode remains off until the real OIDC settings are supplied, and no scan schedule or deadline publication is enabled. Deadline review/approval screens and automated official-source adapters remain unfinished. Before team cutover, provision IP3's approved managed database and OIDC configuration, complete those workflows, test role enforcement and recovery, reconcile a fresh workspace export, and obtain source-specific approval for automated retrieval.

## Legacy material

The Apps Script package under `legacy/google-workspace/` is separate from the React app. It is historical, was not live-deployed, and should be reviewed and tested in a dedicated Workspace before running any setup or triggers. No production account settings, OAuth tokens, API keys, or CV document are included.

The optional Node workbook authoring scripts in `legacy/generators/` require a separately provisioned `@oai/artifact-tool` runtime. The SOP generator requires Python and `python-docx`. These are not dependencies of the dashboard. Rebuilds write to `legacy/rebuilt/`; the delivered workbooks remain unchanged.
