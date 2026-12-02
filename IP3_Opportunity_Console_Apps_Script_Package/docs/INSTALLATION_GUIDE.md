# Installation Guide

## 1. Prepare the Google Sheet

1. Upload `IP3_Opportunity_Management_OS.xlsx` or the existing tracker workbook to Google Drive.
2. Open it with Google Sheets.
3. Confirm these tabs exist:
   - `Opportunity Tracker`
   - `Document Checklist`
   - `Expert CV Matrix`
   - `Key Dates Calendar`
   - `Source Register`
   - `Daily Follow-up Log`
   - `Dropdown Lists`
   - `Dashboard`

The Apps Script can create the support tabs if they do not already exist.

## 2. Add the Apps Script

1. In the Google Sheet, go to `Extensions -> Apps Script`.
2. Replace the default `Code.gs` content with `apps-script/Code.gs`.
3. Add a new HTML file named `Sidebar`.
4. Paste `apps-script/Sidebar.html` into that file.
5. Open project settings and enable `Show appsscript.json manifest file in editor`.
6. Replace the manifest with `apps-script/appsscript.json`.
7. Save the project.

## 3. Authorize the Script

1. Return to the Google Sheet and reload the browser tab.
2. Open `Opportunity Manager -> Initial Setup / Create Forms`.
3. Google will ask for permissions for Sheets, Drive, Forms, Calendar, Docs, and triggers.
4. Approve the permissions using the organization account that should own the Forms and Drive folders.

## 4. Configure Drive and Calendar

After setup, open the `Console Config` tab.

Optional but recommended:

| Setting | What to Paste |
|---|---|
| `UPCOMING_FOLDER_ID` | Folder ID for `Business Development / Opportunities Register 2026 / 01_Upcoming` |
| `CALENDAR_ID` | Shared BD/proposal calendar ID |
| `TEAM_MEMBERS` | Comma-separated owner names |
| `DEFAULT_LEAD` | Default internal lead name |

If `UPCOMING_FOLDER_ID` is blank, the script creates:

`Business Development / Opportunities Register 2026 / 01_Upcoming`

## 5. Use the Console

Reload the Sheet and open:

`Opportunity Manager -> Open Opportunity Console`

Recommended first tests:

1. Add a test opportunity.
2. Create its Drive folder.
3. Create checklist rows.
4. Run readiness check.
5. Generate daily follow-up message.
6. Export a submission summary.

## 6. Google Forms

The setup creates four forms:

- New Opportunity Intake Form
- Document Checklist Form
- Expert/CV Matrix Form
- Daily Follow-up Form

The script stores the Form IDs in `Console Config`.

Form submissions are routed into the tracker through installable triggers.

## 7. Safe Use

- Do not mark `Ready` unless readiness check passes and the final reviewer confirms.
- Do not guess missing donor requirements.
- Keep all source documents in the Drive opportunity folder.
- Keep source time and Bangladesh time separate.
