# Operating Workflow

## System Architecture

```text
Google Forms
    -> structured team intake
Google Sheets
    -> master tracker, dashboard, status, dates, checklist, CV matrix
Apps Script Opportunity Console
    -> ID, folders, checklists, reminders, daily messages, readiness, summaries
Google Drive
    -> source documents and proposal package folders
Google Calendar
    -> deadlines, clarification dates, internal reviews, dispatch reminders
ChatGPT / Agent
    -> source-bound extraction, gap analysis, Go/No-Go note, readiness support
```

## Daily Workflow

1. Check for new EoI/RFP/ToR/RFQ opportunities.
2. Upload official files into the opportunity Drive folder.
3. Enter only source-backed data in `Opportunity Tracker`.
4. Convert deadline to Bangladesh Standard Time and keep source time separately.
5. Review:
   - due today
   - due this week
   - pending Go/No-Go
   - critical gaps
6. Use `Opportunity Manager -> Generate Daily Follow-up Message`.
7. Review and share the message in Google Chat or WhatsApp.

## New Opportunity Workflow

1. Use the `New Opportunity Intake Form` or `Opportunity Console -> Add New Opportunity`.
2. Console generates an Opportunity ID.
3. Console creates the Drive folder and subfolders:
   - `01_Source Documents`
   - `02_Technical Proposal`
   - `03_Financial Proposal`
   - `04_CVs`
   - `05_Legal Documents`
   - `06_Submission Package`
   - `07_Clarifications`
4. Console creates default checklist rows.
5. Console creates key date rows.
6. Proposal team fills missing fields from source documents.

## Checklist Workflow

1. Use the `Document Checklist Form` or update `Document Checklist` directly.
2. Mark each required document as:
   - `Not Started`
   - `Drafting`
   - `Under Review`
   - `Ready`
   - `Submitted`
   - `Not Required`
   - `Gap`
3. Attach file links in the checklist.
4. Before submission, ensure no required rows remain as `Gap`, `Not Started`, or `Drafting`.

## Expert / CV Workflow

1. Use the `Expert/CV Matrix Form` or update `Expert CV Matrix` directly.
2. Add every required role from the ToR/RFP/EoI.
3. Mark CV availability:
   - `Yes`
   - `No`
   - `Partial`
   - `Need Updated CV`
   - `Need External Expert`
4. Readiness check will fail if expert rows are missing or unresolved.

## Calendar Workflow

Use `Opportunity Manager -> Create Calendar Reminders`.

The console creates events for:

- Submission Deadline
- ToR Discussion
- Clarification Deadline

Submission reminders:

- 7 days before
- 3 days before
- 1 day before
- 4 hours before

Other reminders:

- 1 day before
- 2 hours before

## Readiness Workflow

Use `Opportunity Manager -> Run Readiness Check`.

The check reviews:

- source documents attached
- submission deadline verified
- Bangladesh time conversion checked
- email/address/submission mode verified
- legal checklist complete
- expert/CV requirements checked
- technical and financial proposal instructions checked
- addenda/clarifications reviewed
- final package reviewed

Do not mark an opportunity as `Ready` until this passes and the responsible reviewer confirms.

## ChatGPT / Agent Workflow

Use ChatGPT when a team member uploads a ToR/RFP/EoI.

ChatGPT should produce:

- tracker row values
- checklist rows
- expert/CV matrix rows
- key dates rows
- source register rows
- gaps and pending inputs
- clarification questions
- Go/No-Go memo
- daily follow-up message

Every extracted field must remain tied to the source document. If the document is silent, use `Pending Input` or `Gap`.
