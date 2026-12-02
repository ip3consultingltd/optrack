# Google Forms Field Mapping

The Apps Script setup creates four Google Forms and links them to the active spreadsheet.

## 1. New Opportunity Intake Form

| Form Field | Type | Tracker Destination |
|---|---|---|
| Opportunity Title | Short text | `Opportunity Tracker / Opportunity Title` |
| Document Type | Dropdown | `Opportunity Tracker / Document Type` |
| Donor / Publisher | Short text | `Opportunity Tracker / Donor / Publisher / Bid Authority` |
| Sector | Dropdown | `Opportunity Tracker / Sector of Work` |
| Country / Location | Short text | `Opportunity Tracker / Country / Location` |
| Source Deadline | Date/time | `Opportunity Tracker / Submission Date - Local Source Time` |
| Source Time Zone | Dropdown | `Opportunity Tracker / Submission Time Zone` |
| Bangladesh Deadline | Date/time | `Opportunity Tracker / Submission Date & Time - Bangladesh Time` |
| Submission Mode | Dropdown | `Opportunity Tracker / Submission Mode` |
| Source File Link | Link | `Opportunity Tracker / Attachments / Source Files` |
| Internal Lead | Short text | `Opportunity Tracker / Internal Lead Person` |
| Initial Go/No-Go | Dropdown | `Opportunity Tracker / Go/No-Go Decision` |
| Risk Level | Dropdown | `Opportunity Tracker / Risk Level` |
| Notes | Paragraph | `Opportunity Tracker / Notes` |

Automation after submission:

- generates Opportunity ID
- creates Drive folder
- creates checklist rows
- creates key date rows

## 2. Document Checklist Form

| Form Field | Type | Sheet Destination |
|---|---|---|
| Opportunity ID | Short text | `Document Checklist / Opportunity ID` |
| Required Document | Short text | `Document Checklist / Required Document` |
| Source Clause / Page | Short text | `Document Checklist / Source Clause / Page` |
| Responsible Person | Short text | `Document Checklist / Responsible Person` |
| Status | Dropdown | `Document Checklist / Status` |
| File Link | Link | `Document Checklist / File Link` |
| Remarks | Paragraph | `Document Checklist / Remarks` |

## 3. Expert/CV Matrix Form

| Form Field | Type | Sheet Destination |
|---|---|---|
| Opportunity ID | Short text | `Expert CV Matrix / Opportunity ID` |
| Expert Role | Short text | `Expert CV Matrix / Expert Role` |
| Required Qualification | Paragraph | `Expert CV Matrix / Required Qualification` |
| Required Experience | Paragraph | `Expert CV Matrix / Required Experience` |
| Required Skills | Paragraph | `Expert CV Matrix / Required Skills` |
| CV Available? | Dropdown | `Expert CV Matrix / CV Available?` |
| Proposed Expert | Short text | `Expert CV Matrix / Proposed Expert` |
| CV Gap | Paragraph | `Expert CV Matrix / CV Gap` |

## 4. Daily Follow-up Form

| Form Field | Type | Sheet Destination |
|---|---|---|
| Date | Date | `Daily Follow-up Log / Date` |
| Category | Dropdown | `Daily Follow-up Log / Category` |
| Opportunity ID | Short text | `Daily Follow-up Log / Opportunity ID` |
| Owner | Short text | `Daily Follow-up Log / Owner` |
| Next Action | Paragraph | `Daily Follow-up Log / Next Action` |
| Due Date | Date | `Daily Follow-up Log / Due Date` |
| Status | Dropdown | `Daily Follow-up Log / Status` |
| Notes | Paragraph | `Daily Follow-up Log / Notes` |

## Recommended Owner Values

Adjust to your team:

- BD Lead
- Proposal Coordinator
- Technical Lead
- Admin
- Finance
- CV Manager
- Final Reviewer

## Rule

Forms are for structured intake. The Google Sheet remains the single source of truth.
