# CareDesk · Three hospital workspaces

A shareable hospital application prototype with three focused workspaces and fictional Meadow Hospital sample data. India-oriented examples use INR and 15-minute appointment slots.

## Entry points

| Path | Workspace | Main workflows |
| --- | --- | --- |
| `/` | Workspace hub | Open or copy a link to any workspace |
| `/front-office/` | Front Office | Patient registration, appointments, check-in, live queue, billing, receipts, daily summary |
| `/provider/` | Provider Portal | Preview a physician's day, assigned patient history, consultation drafts, documentation, completion |
| `/admin/` | Administration | Provider records and fees, staff directory, departments and rooms, daily summary, activity, hospital display name |

Every workspace includes a switcher, a direct share link, a walkthrough and a reset control. Old root links such as `/#providers` redirect to the correct workspace. Optional `?doctor=D3` links select a provider or appointment filter.

## Connected journey

1. Reception registers or chooses a patient, books a visit, checks them in and calls them.
2. Open provider selects that visit's doctor in the Provider Portal.
3. The provider starts the consultation, saves documentation as a draft and completes the visit.
4. The front office sees the completed status and collects the linked invoice's outstanding balance.

The provider can record reason, findings and assessment, plan, optional order text and a follow-up date. Required documentation is checked at completion. Completed notes are read-only while the visit is completed. The short undo window restores the visit to consultation and its note to draft. Follow-up dates are notes; reception must book the next appointment. Orders and prescriptions are not transmitted.

Providers are managed in Administration → Providers. Inactive or away providers cannot receive new bookings or check-ins for the affected day. Existing checked-in visits can still progress and be completed. Existing appointments and invoices retain the fee captured at booking, even if a provider's fee changes.

## Demo data and storage

`dist/data.js` creates 24 fictional patients, four doctors, 24 visits and sample invoices relative to the current browser date. Administration adds a fictional staff roster on first load. All three workspaces use the same browser-local storage key, `caredesk-front-office-demo-v1`, with additive normalization so earlier prototype records remain usable.

Changes propagate to other open tabs on the same origin through browser storage events. Each visitor/browser has a separate demo. Sharing a URL does not share local edits. Reset restores the fictional records across all three workspaces in that browser. Consultation revision checks prevent an old open form from overwriting a newer saved note; this is not a collaborative server database.

## Running and source layout

Serve `dist` as a static site; no dependencies or build are required. `.openai/hosting.json` points to `dist`. The three entry HTML pages load shared `data.js`, `app.js`, `styles.css` and `workspace.css`. The provider and administration modules add their own views and styles. The root hub uses `hub.js`.

- `app.js`: shared data, reception workflows, provider management, role navigation, dialogs and persistence.
- `provider.js` / `provider.css`: doctor-facing views and documentation.
- `admin.js` / `admin.css`: operational overview, staff, departments, room assignments and activity.
- `workspace.css`: shared workspace navigation, themes and the public hub.

## Prototype boundaries

The published demo is public so anyone with a link can explore all three workspaces. Role labels and the physician selector are previews, not authenticated roles or access controls. The staff directory does not send invitations or create accounts. Use fictional information only.

There is no server database, EHR, insurance verification, messaging, payment gateway, clinical decision support, signed clinical record or production audit trail. Payment actions record demo amounts only. The activity panel shows recent prototype actions. Data is browser-local and should not be used for real hospital operations.

## Verification

Browser checks cover reception check-in and doctor handoff, draft saving and completion, immediate status updates in another front-office tab, staff creation, department views and copied share URLs. Module checks cover ownership validation, stale consultation drafts, completion requirements, migration and escaping. JavaScript syntax and local asset references are checked before publication. Responsive layouts are reviewed at desktop and 390px mobile width.
