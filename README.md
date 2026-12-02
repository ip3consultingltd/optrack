# IP3 Opportunity Intelligence

A standalone React prototype for IP3 Consulting's Bangladesh opportunity desk. It does not edit or sync to the linked Google Sheet, schedule scans, send email or run the supplied Apps Script. Imported workbooks are read inside the browser.

## Open locally

From this folder, run `node serve.mjs` with Node.js 22 or newer, then open [http://127.0.0.1:5188/](http://127.0.0.1:5188/). The prebuilt `dist/` runs without a package installation. Stop with Ctrl+C. For development and the data layout, see [Developer handoff](HANDOFF.md).

The server binds only to this computer. The layout is mobile-responsive, but this loopback address does not make it accessible from another device. Local edits are scoped to this browser profile and address/port. Use **Workspace backup** in the top bar to export or restore the complete JSON dataset, including saved follow-ups and source scans. A CSV is a report, not a complete workspace restore.

## Daily workflow

1. Start at **Pursuit queue**. Review the strongest candidates, then switch to **Due in 7 days** to catch shorter deadlines. Use **All records** to see history, duplicates and pipeline entries.
2. Open the issuer page; compare the full notice, amendments, original time zone and applicant class. Check the mandatory credentials against the correct profile. Record an owner, next action and follow-up date.
3. Check **Source watchlist** for daily and weekly sources. Open a playbook to use a prepared search and hand-picked official channels. Record the scan after checking. Add leads manually or import an updated Excel snapshot. Imports merge by ID and retain local follow-up notes.
4. Export the filtered queue or follow-ups to CSV for the BD meeting. Do not treat the CSV, a fit tag or an aggregator listing as a submission clearance.

## Evidence and coverage

- The seed contains all 40 records from the supplied tracker and four listing-only BRAC leads. The C2 bridge duplicate is retained in history but excluded from the default queue and open counts. Shared multi-role listing URLs are not collapsed.
- The separate Source Registry workbook retains all 71 supplied rows and the original pasted inventory, adds four researched channels and records publisher evidence for 16 source rows. Two BPPA rows share one endpoint; they are not independent coverage.
- **Government:** [BPPA services](https://www.bppa.gov.bd/advertisement-notices/advertisement-services.html) and [e-GP](https://www.eprocure.gov.bd/) for current services; APPs are pipeline. Match reference, agency and package, then recheck amendments.
- **MDBs:** use [ADB CSRN](https://www.adb.org/rss/adbbo.asp) for firm and individual consultancy, [World Bank project notices](https://projects.worldbank.org/en/projects-operations/opportunities) for borrower procurement, and [WBG RFx Now guidance](https://www.worldbank.org/en/about/corporate-procurement/business-opportunities/operational-consulting-opportunities) for bank-direct procurement.
- **UN and implementers:** use [UNGM](https://www.ungm.org/Public/Notice) for contract notices, [UN Partner Portal](https://www.unpartnerportal.org/landing/opportunities/) for CSO partnership calls, and [BRAC e-Tender](https://tender.brac.net/) for domestic RFPs. Check the applicant class per notice.
- **Climate and bilateral:** use [GGGI procurement](https://gggi.org/procurement/), [GCF procurement](https://www.greenclimate.fund/about/procurement) and the [FCDO supplier gateway](https://www.gov.uk/government/organisations/foreign-commonwealth-development-office/about/procurement). Use [ReliefWeb Jobs](https://apidoc.reliefweb.int/read/resources/jobs/) for discovery only; its API requires an approved app name.

## First review, 22 November 2026

| Track | Lead | Publisher date | First action |
|---|---|---|---|
| Individual | [Senior Project Management Specialist](https://bppa.gov.bd/advertisement-services/details-10719.html) | 23 Nov, 3:00 PM | Test the 15-year and DPP/project-management requirements against the CV. |
| Individual | [Senior M&E Specialist, SD-10](https://bppa.gov.bd/advertisement-services/details-10718.html) | 30 Nov, 4:00 PM | Obtain the package-specific ToR and identify role-level evidence. |
| Firm | [Classroom and ICT/AI readiness assessment](https://bppa.gov.bd/advertisement-services/details-10717.html) | 9 Dec, 5:00 PM | Map education assessment references and check whether an ICT infrastructure partner is required. |
| Unconfirmed | [BRAC Green Skills, RFP-3178](https://tender.brac.net/) | 25 Nov, as listed | Verify the full RFP and applicant class, then check TVET and green-transition references. |

The fit profiles draw on [IP3's published capabilities](https://ip3-bd.org/capabilities), [Mohammad Syful Hoque's public profile](https://ip3-bd.org/people), and his matching May 2026 academic CV found locally. The CV itself is not packaged or uploaded.

## Before automating

Start with manual checks and compare two weeks of results to official notices. Only then add approved source adapters: structured APIs where authorized, public listings with documented access rules, and user-approved intake for restricted portals or email. Record check time, notice identity, original deadline text, evidence, failures and stale records separately. Human review remains necessary before changing a deadline or approving a bid.
# optrack
