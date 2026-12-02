# ChatGPT / Agent-Assisted Workflow

This workflow lets the team start immediately without a full Workspace Add-on.

## When to Use

Use ChatGPT/Agent when the team has a ToR, RFP, EoI, REoI, RFQ, addendum, clarification, or contract notice and needs structured tracker-ready data.

## Source-Bound Rule

The extraction must be based only on the source document. Do not guess missing fields.

Use:

- `Pending Input` when a field is missing or must be checked.
- `Gap` when a missing item blocks readiness.
- `Not Mentioned` only when the source explicitly does not mention the item or when a field allows that value.

## Extraction Prompt

```text
Extract this ToR/RFP/EoI into IP3's opportunity tracker format.

Rules:
1. Use only information written in the source document.
2. Do not guess deadlines, addresses, eligibility, required experts, legal documents, or proposal instructions.
3. Keep source deadline and Bangladesh converted deadline separate.
4. Mark missing information as Pending Input or Gap.
5. Include source clause/page references where possible.

Return:
1. Opportunity Tracker row
2. Document Checklist rows
3. Expert/CV Matrix rows
4. Key Dates Calendar rows
5. Source Register rows
6. Gaps / Pending Input
7. Clarification questions
8. Go/No-Go memo
9. Daily follow-up message
```

## Opportunity Tracker Output Columns

```text
Opportunity ID
Status
Document Type
Opportunity Title
Sector of Work
Donor / Publisher / Bid Authority
Country / Location
Submission Date - Local Source Time
Submission Time Zone
Submission Date & Time - Bangladesh Time
Submission Date & Time - International Time
ToR / Pre-bid Discussion Date
ToR Discussion Mode
ToR Discussion Link / Venue
Question / Clarification Deadline
Submitted To - Person/Unit
Submission Mode
Softcopy Email Address
Hardcopy Address
Number of Copies
Key CV / Expert Requirement
Legal Documents Needed
Housekeeping Documents Needed
Financial Proposal Required?
Technical Proposal Required?
Key Instructions
Eligibility / Conflict Restrictions
Attachments / Source Files
Internal Lead Person
Go/No-Go Decision
Risk Level
Gaps / Pending Input
Last Updated
Notes
```

## Go/No-Go Memo Prompt

```text
Prepare a source-bound Go/No-Go memo for this opportunity.

Use these sections:
1. Opportunity summary
2. Strategic fit
3. Eligibility and conflict restrictions
4. Required experts and CV gaps
5. Required legal/admin documents
6. Technical and financial proposal requirements
7. Submission deadline and mode
8. Key risks
9. Missing information / clarification questions
10. Recommendation: Go, No-Go, Pending, Need Partner, or Need Expert

Do not infer requirements not stated in the source.
```

## Readiness Review Prompt

```text
Run a readiness check using IP3's minimum verification rules.

Check:
1. Source ToR/EoI/RFP attached
2. Submission deadline verified
3. Bangladesh time conversion checked
4. Submission email or address verified
5. Legal documents checklist completed
6. CV/expert requirements checked
7. Technical and financial proposal instructions checked
8. Addenda/clarifications reviewed
9. Final package reviewed by responsible person

Return:
- Ready / Not Ready / Review Needed
- Passed checks
- Gaps
- Recommended next actions
```

## Daily Follow-up Prompt

```text
Generate today's daily opportunity follow-up message.

Use this format:

Daily Opportunity Follow-up - [date]

1. Due Today
- [Opportunity ID] - [Title] - [Deadline BST] - Owner: [Name]

2. Due This Week
- [Opportunity ID] - [Title] - [Deadline BST] - Status: [Status] - Gap: [Gap]

3. Pending Go/No-Go
- [Opportunity ID] - [Title] - Decision needed: [Decision type]

4. Critical Gaps
- [Opportunity ID] - [Title] - [Gap]
```

## Practical Import Method

1. Team uploads a source document to ChatGPT.
2. ChatGPT returns structured rows.
3. Team reviews for source accuracy.
4. Team pastes rows into the Google Sheet or uses Forms.
5. Apps Script creates folders, reminders, checklists, readiness logs, and summaries.
