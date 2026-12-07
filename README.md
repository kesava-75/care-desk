# CareDesk · Andhra Pradesh hospital workspaces

A shareable hospital application prototype with three focused workspaces and fictional Meadow Hospital sample data. A shared provider directory connects the hospital roster, referrals and facility-specific payer networks across all three workspaces. The Andhra Pradesh configuration adds Telugu/English token operations and private/TPA plus Dr NTR Vaidya Seva / AB PM-JAY insurance coordination. Examples use INR, 15-minute appointment slots and the hospital service date in Asia/Kolkata.

## Entry points

| Path | Workspace | Main workflows |
| --- | --- | --- |
| `/` | Workspace hub | Open or copy a link to any workspace |
| `/front-office/` | Front Office | Shared provider directory, registration, appointments, check-in, bilingual token operations, Insurance Desk, billing, receipts and summary |
| `/provider/` | Provider Portal | Shared provider directory and profile-change requests, physician queue, consultation notes, insurance documentation tasks and completion |
| `/admin/` | Administration | Directory management and change reviews, providers, staff, rooms, AP workflow settings, payer profile versions, activity and operational metrics |
| `/display/` | Waiting-room display | Token numbers, rooms, queue status and English/Telugu language control |

Every workspace includes a switcher, a direct share link, a walkthrough and a reset control. Old root links such as `/#providers` redirect to the correct workspace. Optional `?doctor=D3` links select a provider or appointment filter.

Direct workflow routes: `/front-office/#insurance`, `/front-office/#queue`, `/provider/#documentation` and `/admin/#ap-settings`. A provider task link can include `?doctor=D1&case=AP-104#documentation`.

## Shared provider directory

Open `/front-office/#directory`, `/provider/#directory` or `/admin/#directory` to view the same browser's directory. The hub links directly to each view, and the root shortcut `/#directory` opens the Front Office directory. Administration's existing `/admin/#providers` route continues to manage provider names, specialties, fees, rooms and active status.

The shared directory provides three views:

| View | Records and workflow |
| --- | --- |
| Our providers | The existing hospital doctor roster, with branch, qualification, language, credential-reference and descriptive OPD information. Front Office can book internal clinicians. |
| Referrals | Fictional external clinicians linked to specific facilities, with specialty, languages, referral acceptance and source/verification information. These records do not become internal doctors or token queues. |
| Payer networks | Fictional facility-specific participation records, including payer or scheme, product/package, services, effective dates and review status. These records do not grant patient eligibility or case authorization. |

Providers can request changes to their own contact, language, OPD and availability information. Administration reviews the proposed changes before they take effect in the shared record. Requests preserve the original snapshot so a stale request cannot silently overwrite a newer provider edit. Approved availability changes use the same away-date state as bookings and check-in; descriptive OPD hours do not create appointment slots automatically.

Administration can maintain the sample referral and network records and run a deterministic review assistant to flag missing information, stale verification dates, possible duplicates and pending requests. Findings are suggestions for staff review. The assistant does not query a professional registry, confirm credentials, contact providers, determine payer participation or approve changes automatically.

All clinicians, facilities and network relationships in this directory are fictional. Official identifiers are blank or visibly marked as demonstration values. A sample review status is not official verification. HPR/HFR/NMR and insurer/scheme integrations are not connected. The same browser-local and role-preview boundaries apply to every directory view.

## Andhra Pradesh insurance demonstration

The Insurance Desk shares cases and documentation tasks with the Provider Portal. Eligibility, preauthorization, discharge authorization and claim payment have independent statuses and references. A recorded authorization does not mark a claim paid or alter the separate OPD invoice.

Four fictional scenarios are added without replacing existing browser records:

| Case | Route | Starting point |
| --- | --- | --- |
| `PR-101` | Private / TPA | Billing estimate missing |
| `AP-104` | AP government scheme | Doctor clinical evidence missing; start here for the connected handoff |
| `PR-102` | Private / TPA | Submitted request; ready to simulate a query, approval or decline |
| `AP-105` | AP government scheme | Preauthorization recorded; discharge summary requested |

The deterministic **Workflow assistant · simulated** checks the current checklist and creates owner-specific tasks. It does not call an LLM, extract uploaded files, determine clinical necessity or decide real coverage. Nonclinical sample documents are received and reviewed at the desk. Doctors provide clinical responses in their scoped Documentation tasks page; those responses are separate from consultation notes and use revision checks.

After all required evidence is reviewed, a coordinator must explicitly confirm the packet before a simulated submission. Payer simulation controls demonstrate queries, decisions, final authorization and settlement. All reference numbers are marked `DEMO`. Submission revisions reject stale review forms. Changing the doctor on a draft/query case reassigns its tasks and requires the new doctor to review clinical evidence; existing responses are retained in the record. Submitted/authorized packets keep their treating-doctor assignment fixed in this prototype.

Payer profiles capture demonstration version, effective date, coordinator and checklist guidance. New cases snapshot the profile. Editing a profile leaves existing case snapshots intact. Package names, amounts and requirements are illustrative; this demo does not configure current benefit limits, hospital empanelment or regulator/scheme approval deadlines.

Workflow references used for design:

- [AIIMS Mangalagiri, January 2025 documentation tender for Dr NTR Vaidya Seva / PM-JAY](https://www.aiimsmangalagiri.edu.in/wp-content/uploads/2025/01/Tender-Document-3.pdf): a hospital-specific structural workflow reference, not universal current AP policy.
- [Union Health Ministry, August 2024 parliamentary response](https://sansad.in/getFile/lsapps/loksabhaquestions/annex/182/AU2046_4SzWn3.pdf?source=lsapps): describes PM-JAY convergence with the state scheme.
- [HDFC ERGO cashless claims workflow](https://www.hdfcergo.com/claim/register-health-insurance-claim/cashless-claims): an example private-payer process, not a universal checklist.

## Token operations

New tokens use doctor-specific prefixes and a daily sequence, such as `GM-004` or `PED-004`. Existing issued tokens are preserved during migration. Reprinting and temporary absence never allocate a second token. Returning patients keep their original arrival time and token.

Front Office and the Provider Portal support call, recall, temporary absence with a reason, rejoin, and pause/resume. Calling ahead of arrival order requires a staff-recorded reason; clinical priority is not assigned by AI. A doctor cannot have two patients called/in consultation concurrently. Pausing stops new calls while existing consultations may finish.

The display shows only tokens, rooms and operational queue states, with no patient names, patient IDs, clinical notes, insurance data or absence reasons. It reads the same browser's data and responds to storage events. Token slips are always bilingual. The optional staff **Announce token** control uses voices available on the device and reports fallback when Telugu speech is unavailable. No messages are sent.

## Connected journey

1. Reception registers or chooses a patient, books a visit, checks them in and calls them.
2. Open provider selects that visit's doctor in the Provider Portal.
3. The provider starts the consultation, saves documentation as a draft and completes the visit.
4. The front office sees the completed status and collects the linked invoice's outstanding balance.

The provider can record reason, findings and assessment, plan, optional order text and a follow-up date. Required documentation is checked at completion. Completed notes are read-only while the visit is completed. The short undo window restores the visit to consultation and its note to draft. Follow-up dates are notes; reception must book the next appointment. Orders and prescriptions are not transmitted.

Providers are managed in Administration → Providers. Inactive or away providers cannot receive new bookings or check-ins for the affected day. Existing checked-in visits can still progress and be completed. Existing appointments and invoices retain the fee captured at booking, even if a provider's fee changes.

## Demo data and storage

`dist/data.js` creates 24 fictional patients, four doctors, 24 visits and sample invoices relative to the current hospital service date. New sample addresses use Andhra Pradesh towns. Administration adds a fictional staff roster on first load. `operations.js` adds the four insurance cases, task records, payer profiles and queue preferences. `directory-data.js` adds provider profiles, fictional facilities, referral clinicians, sample payer relationships and profile-change requests while retaining the existing doctor roster. All workspaces use the same browser-local storage key, `caredesk-front-office-demo-v1`, with additive normalization so earlier prototype records remain usable.

Changes propagate to other open tabs on the same origin through browser storage events. Each visitor/browser has a separate demo. Sharing a URL does not share local edits. Reset restores the fictional records across all three workspaces in that browser. Consultation revision checks prevent an old open form from overwriting a newer saved note; this is not a collaborative server database.

## Running and source layout

Serve `dist` as a static site; no dependencies or build are required. `.openai/hosting.json` points to `dist`. The three entry HTML pages load shared `data.js`, `app.js`, `styles.css` and `workspace.css`. The provider and administration modules add their own views and styles. The root hub uses `hub.js`.

- `app.js`: shared data, reception workflows, provider management, role navigation, dialogs and persistence.
- `operations.js`: shared insurance state transitions, task ownership, review gates, migrations, token numbering, queue rules and IST dates.
- `directory-data.js`: additive provider-directory records, sample data, validated edits, provider change requests, admin review and computed data-quality findings.
- `directory.js` / `directory.css`: the shared directory views, filters, profile details, editing and review interactions across all three workspaces.
- `insurance.js` / `insurance.css`: Front Office Insurance Desk and clearly labeled workflow/payer simulations.
- `tokens.js` / `tokens.css`: bilingual token desk, printed slips and optional device speech.
- `display.js` / `display/index.html`: token-only waiting-room display.
- `provider.js` / `provider.css`: doctor-facing views and documentation.
- `admin.js` / `admin.css`: operational overview, staff, departments, room assignments and activity.
- `workspace.css`: shared workspace navigation, themes and the public hub.

## Prototype boundaries

The published demo is public so anyone with a link can explore all three workspaces. Role labels and the physician selector are previews, not authenticated roles or access controls. The staff directory does not send invitations or create accounts. Use fictional information only.

There is no server database, EHR connection, real insurance verification, payer integration, OCR, LLM service, messaging gateway, payment gateway, clinical decision support, signed clinical record or production audit trail. Payment actions record demo amounts only. The activity panel shows recent prototype actions. Data is browser-local and should not be used for real hospital operations. Cross-device/multi-user concurrency requires an authoritative backend; localStorage is not a production queue service.

## Verification

The existing workspaces were verified for registration/check-in, doctor handoff, consultation completion, billing, staff management and desktop/mobile navigation. AP browser checks cover the insurance doctor response appearing immediately in the Front Office tab, review confirmation, submission, query/response/resubmission, partial authorization, absent/rejoin/call, token-slip preview, public-display updates and Admin language changes propagating to the display.

Run `node tests/operations.test.cjs` for the full simulated insurance lifecycle, required evidence and review gates, task ownership/stale responses, payer-profile snapshots, treating-doctor reassignment, additive migration, insurance/OPD financial isolation, queue control/override rules, duplicate-token prevention and IST date boundaries. Module integration checks also exercise case creation and the discharge/claim/payment UI actions. JavaScript syntax, whitespace and local asset references are checked before publication.

Run `node tests/directory.test.cjs` for directory migration, provider-change review, stale-edit protection, availability effects, external-provider isolation and network-record validation.

Directory browser checks verified specialty filtering, selected-doctor booking and fee display, provider change submission, administrator approval, approved languages propagating to an open Front Office tab, booking restrictions on a future away date, future absence retained in the roster edit form, a referral facility with no network records keeping its visible filter, and the simulated review assistant. Directory changes also passed JavaScript syntax, local asset references, whitespace checks and the existing operations test suite.
