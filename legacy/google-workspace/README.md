# IP3 Opportunity Console

This package turns the opportunity tracker into a semi-automated Google Workspace operating system for EoI, REoI, RFP, ToR, RFQ, addendum, and clarification tracking.

## What It Includes

- `apps-script/Code.gs` - Google Sheets-bound Apps Script backend.
- `apps-script/Sidebar.html` - user-friendly Opportunity Console sidebar.
- `apps-script/appsscript.json` - Apps Script manifest and OAuth scopes.
- `docs/INSTALLATION_GUIDE.md` - step-by-step installation.
- `docs/OPERATING_WORKFLOW.md` - daily/weekly operating model.
- `docs/FORM_FIELD_MAPPING.md` - Google Forms and sheet mapping.
- `docs/CHATGPT_AGENT_WORKFLOW.md` - source-bound ChatGPT extraction workflow and prompts.

## Recommended Stack

- Google Sheets: master opportunity database.
- Google Drive: source documents and proposal package folders.
- Google Calendar: deadlines and reminders.
- Google Forms: structured team intake.
- ChatGPT/Agent: extraction, gap checks, Go/No-Go notes, readiness checks, and daily follow-up drafts.

## Core Console Actions

- Add New Opportunity
- Generate Opportunity ID
- Create Drive Folder
- Create Checklist
- Create Calendar Reminders
- Update Status
- Generate Daily Follow-up Message
- Run Readiness Check
- Export Submission Summary

## Important Rule

The console does not guess donor requirements. If a source file does not state a deadline, address, expert requirement, eligibility rule, or proposal instruction, keep it as `Pending Input` or `Gap`.
