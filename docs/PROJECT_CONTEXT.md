# CareDesk project context

This handoff records CareDesk-specific product context and the current prototype boundaries. It contains no patient records or unrelated conversation history. The validation plan is prospective; no pilot results or performance improvements are claimed.

## Purpose and workspaces

CareDesk is an Andhra Pradesh hospital application prototype. It demonstrates connected hospital desk workflows using fictional Meadow Hospital records, INR amounts and hospital service dates in `Asia/Kolkata`.

| Workspace | Implemented prototype interactions |
| --- | --- |
| Front Office | Registration, 15-minute appointments, check-in, English/Telugu token queues and slips, Insurance Desk, OPD invoices and demo payment records |
| Provider Portal | Selected-doctor queues, consultation drafts/completion, insurance documentation tasks and provider profile-change requests |
| Administration | Providers, staff, rooms, workflow preferences, payer-profile versions, directory maintenance, request review and recent activity/summary views |

A hub links the workspaces. The waiting-room display shows tokens, rooms and operational queue status without patient identities. The shared provider directory distinguishes internal hospital clinicians, external referral clinicians and facility-specific payer-network records. Directory records support filtering, sample verification information, controlled edits and review requests; they do not verify real credentials or network participation.

## Implemented functionality and simulated behavior

The implementation is a buildless static HTML/CSS/JavaScript application. The tracked `dist/` directory is the actual hand-authored source. There is no server application or shared database. Each browser profile/origin stores its own state in localStorage under `caredesk-front-office-demo-v1`; open tabs on that same origin receive storage events. Different browsers, devices, hostnames, ports and the Sites deployment have separate records. A shared URL shares the interface only.

Implemented browser interactions include additive seed migrations, form validation, selected revision guards, provider availability restrictions, booking-time fee snapshots, queue transition rules, insurance checklist/task ownership and separate financial states. These guards demonstrate workflow rules; they do not provide access control or reliable concurrent transactions. Browser storage can be cleared, overwritten or unavailable.

| Demonstration | What actually happens |
| --- | --- |
| Workflow assistant | Deterministic checklist review creates owner-specific local tasks; no OCR, extraction, LLM or autonomous clinical/coverage decision |
| Directory review assistant | Computed findings flag missing/stale information, possible duplicates and pending requests; staff retain review decisions |
| Private insurer/TPA and AP government-scheme cases | Fictional cases demonstrate documentation, eligibility, preauthorization, payer queries, discharge authorization, claim submission and settlement using `DEMO` references |
| Payer responses | Staff-operated simulation controls record queries, approvals, declines and settlement; nothing is transmitted to a payer or scheme |
| Documents and provider responses | Sample checklist state and text are stored locally; no actual file upload, HMIS/EHR retrieval or document extraction |
| OPD collections and claim payments | Local demo amounts and receipts are recorded; no live payment, remittance feed or bank reconciliation |

The government-scheme examples are labeled Dr NTR Vaidya Seva / AB PM-JAY — Andhra Pradesh. Payer requirements, packages, amounts and source references are illustrative design material, not verified current coverage rules or turnaround commitments. Private insurer/TPA and government routes remain distinct demonstrations.

Role labels, the physician selector and client-side workspace guards are previews. Authentication, an authoritative shared backend, HMIS/EHR integration, NHCX/payer connectivity, OCR, LLM agents and live payments are **not implemented**. The staff directory creates no accounts or invitations. The activity view is not a production audit trail. Orders, prescriptions, referrals and messages are not transmitted.

## Important workflow rules

1. Keep eligibility, preauthorization, discharge authorization, claim settlement and OPD billing separate. Eligibility is not authorization; either authorization is not payment. Insurance settlement does not change OPD invoices or the clinical visit status.
2. Review all required evidence for the current phase and obtain explicit coordinator confirmation before a simulated submission. Clinical evidence must come from the assigned treating doctor's documentation task; nonclinical evidence has separate receipt and review steps.
3. Preserve revision checks, packet submission guards and case snapshots of payer-profile versions. Draft/query treating-doctor reassignment reassigns tasks and requires new clinical review; submitted/authorized assignments remain fixed in this prototype.
4. Tokens use doctor-specific daily sequences. Reprints, temporary absence and rejoin retain the original token and arrival time. Absence and calling ahead require a recorded reason. Only one patient can be called/in consultation per doctor; a pause prevents new calls while an existing consultation may finish.
5. Inactive or away providers cannot receive new bookings/check-ins for the affected day; existing checked-in visits can finish. Booked consultation fees survive later provider fee edits. Descriptive OPD hours do not create slots automatically.
6. Provider profile requests require Administration review and stale-snapshot checks. Referrals stay outside internal doctor/token rosters. Facility/product/service/date-specific network records never establish a patient's eligibility or authorize treatment.
7. Use `CareDeskOps.serviceDate()` in `Asia/Kolkata` for business dates and retain date-only fields separately from ISO event timestamps. Some receipt/activity display formatting still follows the device locale.

## Agreed first commercial focus

The agreed first commercial focus is **insurance documentation, payer-query follow-up, discharge coordination and payment reconciliation**. These are the initial problems to validate with hospital staff. The broader registration, provider directory and queue prototype supplies supporting workflow context; it is not evidence that all modules are ready for commercial hospital use.

This is an agreed product direction, not a delivered integration or a proven business outcome. The present payment demonstration records a settlement amount; operational reconciliation against real remittances remains future work.

## Planned validation

The planned validation is with **one hospital and 5–10 authorized, de-identified cases**. It has not been completed by this check-in. The current browser/public demonstration remains fictional-data-only. Do not enter pilot records into it or commit cases, documents, exports or patient identifiers to this repository. Any pilot needs a separately agreed, authorized data-handling environment and scope.

The agreed measures are staff preparation time, missing-information queries and discharge-decision-to-complete-submission time, with payer response time measured separately. The following operational definitions are proposed for the pilot protocol and still need hospital agreement:

| Measure | Proposed capture |
| --- | --- |
| Staff preparation time | Active staff minutes assembling, checking and preparing a packet; distinguish rework and waiting from active work |
| Missing-information queries | Count queries attributable to missing or incomplete information per case; record stage and reason separately from clinical/coverage disputes |
| Discharge-decision-to-complete-submission time | Elapsed time from the treating team's discharge decision to submission of the complete reviewed packet; preserve both timestamps |
| Payer response time, separately | Elapsed time from acknowledged complete submission to payer query/decision; record resubmission cycles separately |

Compare observed workflow/baseline results using the same definitions. Record exceptions and distinguish staff-controlled preparation from payer-controlled waiting. No target reduction, guaranteed discharge time or guaranteed payer response is agreed here. Existing prototype timestamps and summaries do not implement validated measurement instrumentation or pilot reporting.

## Proposed future work

The next proposed work is to map the selected hospital's actual documentation, query, discharge and reconciliation process; agree the pilot protocol; and validate the commercial focus before expanding scope. Hospital-specific payer/scheme requirements and authorized data access must be confirmed for that setting.

Potential engineering work includes authentication and authorization, durable shared storage, concurrency control, production auditability, secure document handling and measurement instrumentation. HMIS/EHR, NHCX/payer connections, OCR, LLM assistance, live payments and remittance reconciliation are possible later projects requiring separate scope and validation. None is a completed integration or an implementation commitment in this handoff.

## Developer orientation and provenance

See `README.md` for the source layout, local commands, routes, scenario IDs, test coverage and browser smoke-check guidance. `AGENTS.md` records maintenance invariants. Run `npm test`; serve `dist/` locally with `npm start` (Python 3), and use the same origin across workspace tabs. No dependencies or build are required.

The available source was recovered from the existing CareDesk Sites source repository at commit `8b19cd1bc8db5976e573bcc692e9d1a3782d83fe`, preserving its five commits. The recovered tree already contained `dist/`, `tests/`, `README.md` and `.openai/hosting.json`; it had no `AGENTS.md`, `docs/PROJECT_CONTEXT.md`, `package.json` or `.gitignore`. Those handoff files were added during this source-control task. No uncommitted changes from an unavailable original workspace can be inferred from that recovered repository.

The hosting manifest retains project `appgprj_6b158b40e8ec81919ba34e02f042e8c7` with static directory `dist`. The GitHub destination is `https://github.com/kesava-75/care-desk.git`. This check-in does not deploy, save a Sites version, change hosting configuration or change the existing audience.
