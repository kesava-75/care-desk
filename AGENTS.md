# CareDesk contributor handoff

Read `README.md` and `docs/PROJECT_CONTEXT.md` before changing behavior. Keep documentation aligned with the source and distinguish implemented browser interactions, simulations, agreed product decisions and proposed future work.

## Source and scope

- `dist/` is the hand-authored application source. Keep every required HTML, CSS, JavaScript and SVG file tracked; do not treat it as disposable build output.
- Preserve the buildless static implementation unless a separate architecture change is requested. There are no npm dependencies or build step.
- Keep the Front Office, Provider Portal and Administration workspaces, shared directory, referrals, facility-specific payer networks and English/Telugu token operations consistent.
- All workspaces share `caredesk-front-office-demo-v1` only in the same browser profile and origin. URL sharing does not share records. localStorage and form revision checks provide no authenticated multi-user backend.
- Preserve additive normalization and existing demo records. Seed only fictional information. Never commit credentials, environment secrets, real patient data (including de-identified pilot records), browser exports, local runtime state or temporary archives. Ignore rules are only a safeguard; review staged content.

## Workflow invariants

- Use `CareDeskOps.serviceDate()` for hospital service dates in `Asia/Kolkata` and `shiftDate()` for service-day arithmetic. Keep event timestamps distinct from date-only business fields.
- Keep eligibility, preauthorization, discharge authorization, claim submission/settlement and OPD invoice/payment states independent. Authorization is not settlement; insurance actions must not advance clinical visits or change OPD collections.
- Require evidence review and an explicit coordinator confirmation before simulated submission. Doctor-owned evidence belongs to the selected treating doctor in the Provider Portal. Preserve revision/stale-form guards, payer-profile snapshots and treating-doctor reassignment restrictions.
- Preserve each patient's issued token and arrival time on reprint, absence and rejoin. Keep doctor/day sequencing, one called/in-consultation patient per doctor, pause behavior and recorded reasons for absence or queue overrides.
- Inactive/away providers cannot receive new bookings or check-ins for the affected service day. Existing checked-in visits can progress. Existing booked fees stay fixed.
- Directory referrals never become internal bookable doctors. Payer-network participation is specific to a facility/product/service/date and never proves patient eligibility or case authorization. Provider profile requests require Administration review and stale-snapshot protection.
- Keep waiting-room displays limited to tokens, rooms and queue states; exclude patient identities, clinical notes, insurance information and absence reasons.

## Claims and limitations

Workflow assistants and payer responses are deterministic simulations. Sample document actions store checklist state and text, not uploaded files. Role labels and physician selection are previews, not authentication or security boundaries. Do not describe authentication, shared backend storage, HMIS/EHR integration, NHCX/payer connectivity, OCR, LLM agents or live payments as implemented. Keep illustrative scheme/payer requirements separate from verified current policy.

## Local checks and source control

Run `npm test` and `git diff --check` from the repository root. The tests use Node built-ins and fictional seeds; no `npm install` is needed. For a preview, run `npm start` with Python 3 installed and open `http://127.0.0.1:5173/`. See the README for routes and browser smoke-check guidance. Report which checks actually ran; historical browser notes are not fresh verification.

Review `git diff --cached` and the staged file list before committing. Preserve unrelated work, existing remotes and Git history. If a destination already has work, integrate on a separate branch without force-pushing or rewriting remote history.

Preserve `.openai/hosting.json` and its existing `project_id` and static directory. A GitHub source check-in does not authorize a Sites deployment. Do not push to the Sites source remote, save a Sites version, deploy or change the deployment audience unless the user explicitly requests that operation.
