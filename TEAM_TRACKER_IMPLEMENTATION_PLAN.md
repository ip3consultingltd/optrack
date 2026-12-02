# IP3 Team Tracker Implementation Plan

**For:** IP3's developer, BD lead, and deadline reviewers  
**Starting point:** The React prototype in `I:\OPPORTUNITY TRACKER`  
**Goal:** One shared tracker, daily checks of approved official sources, and evidence-backed deadlines without losing or rewriting existing records.

## Implementation Status — 2 December 2026

- **Complete in local staging:** Versioned PostgreSQL migrations; dry-run and transactional SHA-256-idempotent importer; exact 44-opportunity/75-source reconciliation; duplicate alias preservation; OIDC-verifying API with role checks; audited team lead intake; version-checked follow-ups; shared manual source-review marks; opt-in dashboard team mode.
- **Verified:** Database row hashes match the immutable workspace export; repeated import is a no-op; integration test covers auth, roles, API writes, stale-version conflict and audit events. The team-mode browser requires IP3's actual OIDC registration/settings and remains off by default.
- **Not yet complete:** Deadline review/approval UI and API, source adapters/scheduler/shadow pilot, production identity/database hosting, restore/rollback exercise, and staff cutover. Do not advertise the current staging setup as the finished production team tracker.

## Recommended Setup

Keep the React dashboard. Add a small TypeScript/Node API, a private PostgreSQL database, and a separate scheduled worker. Use IP3's existing organizational sign-in with invited accounts. Prefer managed PostgreSQL if it meets IP3's hosting, access and backup requirements; the design does not require a specific vendor. Use server-side credentials only. Keep staging and production separate.

The database becomes the team system of record **after cutover**. The Excel files and imported JSON remain immutable migration evidence. The scanner writes observations and review candidates; only authorized reviewers can publish deadline changes. Keep Google Sheets sync, mailbox ingestion, and automated bid submission out of the first release.

## 1. Freeze and Inventory the Inputs

- Run `npm.cmd run data:verify`. At handoff the baseline is **44 opportunity records** (40 Excel plus four researched leads) and **75 source records** (71 supplied plus four research additions). One confirmed duplicate opportunity is part of the 44 and must be retained. These are control totals, not a claim about how many opportunities are open today.
- Before cutover, export a fresh Workspace Backup from each browser where a team member made changes. Use `data/workspace.current.json` as the handoff baseline and retain `data/workspace.seed.json` as the original fallback. The handoff export had zero follow-ups and scans; newer exports may not.
- Keep original Excel files, exports, checksums, and an import manifest in restricted storage. Record filename, hash, schema version, who exported it, when, and what gets imported. Never write back to the original files.

**Done when:** The BD lead agrees which exports to import; every file has a checksum and the original files still pass verification.

## 2. Create the Shared Schema and Access Rules

| Data | Minimum design |
| --- | --- |
| `opportunities`, `opportunity_revisions` | Internal key plus unique, immutable legacy ID; unchanged raw import and provenance; separate editable fields and immutable revision history. Preserve title, track, source, status, fit, notes, and explicit unknowns. |
| `sources`, `source_endpoints` | Keep all registry IDs and their metadata. Multiple registry rows may point to one scan endpoint. Store allowed URLs, role, cadence, access type, owner and approval status. |
| `notice_observations`, `evidence` | Append-only publisher notice and version, canonical URL, capture time, content hash, notice/attachment reference, and page/clause or excerpt. Store evidence copies privately only where permitted. |
| `deadline_versions`, `review_queue` | One timeline per opportunity and event type (submission, clarification, pre-bid, etc.). Store original text, date, time, zone, precision, evidence, review state, reviewer and superseded version. |
| `follow_ups`, `scan_runs`, `audit_events` | Shared owner, due date, notes and decisions; scans with endpoint/run/result; append-only audit for business changes. Preserve imported manual scan notes separately from automated runs. |

Add foreign keys and unique constraints at the database layer. Roles: **viewer** reads; **coordinator** creates leads and manages follow-ups; **reviewer** approves or rejects deadline and status changes; **admin** manages access and source approvals. Enforce permissions on the API, not just the dashboard. The scanner has a restricted service identity and no permission to edit imported records, team decisions, or approved deadlines.

**Done when:** Staging schema migrations run from an empty database, permissions tests pass, and the BD lead names the responsible reviewer and backup reviewer.

## 3. Rehearse a Non-Destructive Migration

1. Build a versioned import command with dry-run mode. Validate format, required fields, and references. Reject ambiguous or conflicting inputs into a report instead of overwriting records.
2. Stage inserts in a transaction. Save each legacy ID, raw record, source workbook/tab/row when known, and import batch. Map follow-ups and scans by ID; keep conflicting entries for staff review. Re-running the same batch hash must be a no-op.
3. Keep duplicate/alias links without deleting either row. For example, retain both `OPP-2026-010` and `OPP-2026-039` and their known canonical relationship. Do not treat a shared URL as proof of identity; it can cover several packages. Confirm official issuer plus notice/package reference before linking a new finding.
4. Compare IDs, row counts, relationships and field digests with the exports. Report missing IDs, added IDs, field changes, duplicates retained, and unmatched follow-ups or scans. Pay particular attention to date-only listings, historical statuses, and notes.

**Done when:** The base import reconciles to 44/75 with zero lost or altered imported records; any extra records from later exports are reconciled separately. The same import can run twice without creating new rows. BD signs off before copying data into production.

## 4. Switch the Dashboard to Shared Data

- Keep the pursuit queue, search, filters, evidence brief, source watchlist, fit profiles, and CSV export. Replace local-only reads and writes with the authenticated API. Retain localStorage for preferences, not team records.
- Add assigned follow-ups, due dates, a deadline review inbox, source health and a history panel. Show **Imported status**, **Team decision**, **Deadline verification** and **Publisher status** separately. A computed elapsed date is not a publisher cancellation.
- Use row versions for concurrent edits. If two staff change the same record, show a conflict and let them compare versions. Make exports permission-aware. The old prototype stays runnable as a read-only reference after the team cutover; do not let two live trackers diverge.

**Done when:** Two accounts can assign, update, and see the same follow-up; an unauthorized user cannot write; and the key legacy dashboard workflows still pass browser tests.

## 5. Pilot Daily Official Source Scans

1. Start with up to three approved official sources from the registry: [BPPA Services](https://www.bppa.gov.bd/advertisement-notices/advertisement-services.html), [ADB consulting notices](https://www.adb.org/business/operational-procurement/consulting), and [BRAC e-Tender](https://tender.brac.net/) are candidates. [UNGM](https://www.ungm.org/Public/Notice) can join after confirming a supported retrieval method. A public listing is not by itself permission to automate retrieval. Record publisher access rules, owner, scan cadence and a manual fallback for each adapter. Leave restricted portals, paid feeds, aggregator links and guidance pages manual or out of scope unless explicitly approved.
2. Schedule the pilot at **09:00 Asia/Dhaka** as a proposed operating time, not a guaranteed start instant. Give each endpoint one job per local scan date, with a lock or queue lease, bounded retries and a catch-up path. Respect each source's rate limits, published access rules, and authentication boundaries. Restrict fetches to approved endpoints, including redirects.
3. List new notices and amendments first; collect details only for relevant notices. Save the raw observation and version hash. Queue new notices, possible duplicates, changes, and ambiguous classifications for review. Use official reference and version as idempotency keys; unchanged reruns must not produce duplicate notices or alerts. Do not auto-archive a lead because the listing dropped it.
4. Record attempted, successful and failed checks separately. An inaccessible, empty-looking or changed page is not proof of no new notices or closure. Detect unexpected response or parser changes, retain the last successful result, and show an explicit partial/failed state. Notify the scan owner when an expected run fails, is late, or falls stale.

**Done when:** Run a **10-business-day shadow pilot** with no production deadline writes. The BD coordinator checks each pilot endpoint against its official listing and logs missed or duplicate leads, failures, and corrections. Enable only adapters that meet the pilot criteria below. Expand the registry in batches after that.

## 6. Verify and Publish Deadlines

1. **Capture:** Record the exact wording, source notice and corrigendum IDs, document issue date, retrieval time, page/clause, event type, and issuer link. Keep each version. Mark listing-only evidence as provisional.
2. **Normalize:** Keep separate fields for publisher date, publisher clock time, and explicit time zone or offset. Store a PostgreSQL `timestamptz` UTC instant only when all required components are known, then display it in `Asia/Dhaka` alongside the original wording. Store incomplete dates as `date`/text with precision metadata. Never assume Dhaka, midnight, or 11:59 PM for a missing value. Use IANA time zones for DST-aware conversion and flag ambiguous local times. [PostgreSQL date and time types](https://www.postgresql.org/docs/current/datatype-datetime.html)
3. **Resolve:** Compare the official notice and any applicable corrigenda. An amendment supersedes a prior value only if it identifies the same notice/package and submission event. If evidence conflicts, is unavailable, or has ambiguous time-zone wording, mark it **Needs review**. Keep the last approved value with a visible warning and do not send a new definitive reminder from the candidate.
4. **Approve:** Show the old and proposed deadlines side by side in Dhaka and publisher time, with evidence. A reviewer accepts, rejects, or holds the candidate with a reason. For an earlier deadline, cancellation, or reopening, require a second reviewer if either deadline is within 48 hours or has already passed.
5. **Publish:** Update the effective version, audit log, and reminder-change event together. Deduplicate reminders, withdraw or replace stale ones, and notify the owner when an approved deadline changes. Leave owner, fit, and Go/No-Go untouched by the scanner.
6. **Recheck:** Do a separate evidence check for pursued opportunities due within 72 hours, and have their owner confirm the official notice again before dispatch. If a recheck fails, keep the last verified deadline and surface its age and the failure. Date-only entries may prompt a verification task, but never a timed submission reminder.

**Done when:** In staging, confidently convert explicit Dhaka and Manila times, cross a midnight boundary correctly, handle a DST ambiguity, and show the correct result for a date-only notice, same-day elapsed cutoff, changed attachment, duplicate amendment, and source outage.

## 7. Cut Over and Run the Service

- **Release gates:** Zero unexplained import differences; no unexplained missed in-scope notices or amendments in the manually reconciled pilot sample; zero automated changes to approved deadlines during the shadow run; every published change traceable to evidence and reviewer; no duplicate records or reminders on replay. Agree a morning completion target and escalation owner. Every scheduled scan must either succeed or explicitly report failure.
- **Recovery:** Before cutover, take a consistent database backup including required evidence, test restoring into staging, and record recovery time and acceptable data loss with IP3. Use the provider's production backup/recovery facilities where available; a one-off export is not a production backup policy. [PostgreSQL backup guidance](https://www.postgresql.org/docs/current/backup.html)
- **Go live:** Briefly pause edits during the final export/import, reconcile again, then move the team to the shared application. Compare production data with the migration manifest and check sign-in, writes, deadline review and scans. Keep the local snapshot as a dated fallback.
- **Rollback:** Disable scan jobs and notifications first. Put shared writes on hold, export any new team changes and audit events, then revert the application or restore after reconciling those changes. Do not restore over unexported team work.
- **Daily ownership:** The coordinator reviews source failures and new leads; reviewers confirm deadline changes; the BD lead resolves priority/Go-No-Go decisions; the developer owns parser fixes and recovery drills.

## First Developer Ticket

Set up staging PostgreSQL and versioned schema migrations, then build the dry-run importer against `data/workspace.current.json`. Deliver the 44/75 reconciliation report, field-level comparison and a no-op re-import test before changing the React application or starting any scheduled scans. See [the existing handoff](HANDOFF.md) for commands and file locations.
