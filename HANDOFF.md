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

The first shared-tracker implementation artifacts are deliberately non-writing. Run `npm.cmd run db:import:preview` to compare `data/workspace.current.json` with the frozen seed and generate `data/migration-preview.json`. The preview must show 44 opportunities, 75 sources, zero field differences, zero dangling task/review references, at least one retained duplicate/alias row, and a replay no-op. The replay result is a deterministic preflight simulation, not a live database transaction.

`db/migrations/001_initial_schema.sql` is the initial schema proposal and has not been applied to staging or production. It contains no credentials and creates no scanner schedules. Have the developer and BD data owner review the schema, provision an isolated PostgreSQL staging database, test the migration and restore procedure, then implement a transactional importer before cutover. Do not point any import command at production until reconciliation is signed off.

## Legacy material

The Apps Script package under `legacy/google-workspace/` is separate from the React app. It is historical, was not live-deployed, and should be reviewed and tested in a dedicated Workspace before running any setup or triggers. No production account settings, OAuth tokens, API keys, or CV document are included.

The optional Node workbook authoring scripts in `legacy/generators/` require a separately provisioned `@oai/artifact-tool` runtime. The SOP generator requires Python and `python-docx`. These are not dependencies of the dashboard. Rebuilds write to `legacy/rebuilt/`; the delivered workbooks remain unchanged.
