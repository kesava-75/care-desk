const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = { window: {}, Intl, Date, console };
vm.createContext(sandbox);
for (const file of ['operations.js', 'data.js', 'directory-data.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'dist', file), 'utf8'), sandbox);
}
const model = sandbox.window.CareDeskDirectoryData;
const ops = sandbox.window.CareDeskOps;
const day = '2026-12-07';
const clone = value => JSON.parse(JSON.stringify(value));
function fresh() {
  const api = { db: sandbox.window.CareDeskSeed(), workspace: 'admin', ui: {}, ops, today: () => day, log() {} };
  model.normalize(api);
  return api;
}
const provider = (api, id = 'D1') => ({ ...api, workspace: 'provider', ui: { clinician: id } });
const canBook = (d, date = day) => d.active !== false && !(d.status === 'Away' && d.awayDate === date);

// Additive normalization: all existing clinical, financial and operational records survive.
const api = { db: sandbox.window.CareDeskSeed(), workspace: 'admin', ui: {}, ops, today: () => day, log() {} };
api.db.doctors[0].phone = '90000 00999';
const existing = clone(api.db);
model.normalize(api);
for (const key of Object.keys(existing).filter(key => key !== 'doctors')) assert.equal(JSON.stringify(api.db[key]), JSON.stringify(existing[key]), key + ' must be unchanged');
for (let index = 0; index < existing.doctors.length; index++) {
  const after = clone(api.db.doctors[index]); delete after.directory;
  assert.deepEqual(after, existing.doctors[index]);
}
assert.equal(api.db.directory.facilities.length, 5);
assert.equal(api.db.directory.referrals.length, 4);
assert.equal(api.db.directory.networks.length, 5);
assert.equal(api.db.doctors.length, 4, 'referral clinicians never become bookable hospital doctors');
assert.ok(api.db.doctors.every(d => d.directory.facilityId === 'F-MEADOW-NELLORE'));
assert.ok(api.db.doctors.every(d => !d.directory.hprId && !d.directory.nmrId));
assert.ok(api.db.directory.facilities.every(f => !f.hfrId));
const once = JSON.stringify(api.db);
model.normalize(api);
assert.equal(JSON.stringify(api.db), once, 'normalization is idempotent');
api.db.doctors[0].directory.opdHours = 'Custom session retained';
api.db.directory.referrals.pop();
model.normalize(api);
assert.equal(api.db.doctors[0].directory.opdHours, 'Custom session retained');
assert.equal(api.db.directory.referrals.length, 3, 'normalization does not resurrect removed sample records');
api.db.doctors.push({ id: 'D5', name: 'Dr. New Sample', specialty: 'Dermatology', room: '105', fee: 600, active: true });
model.normalize(api);
assert.equal(model.getProfile(api, 'D5').verification, 'needs-review');
assert.equal(model.getProfile(api, 'D5').registrationNumber, '', 'new doctors do not receive invented registration details');

// Provider requests are separate from the shared record until an administrator approves.
const requestApi = fresh(), d1 = requestApi.db.doctors[0], doctorPortal = provider(requestApi);
const clinicalBefore = JSON.stringify({ visits: requestApi.db.visits, invoices: requestApi.db.invoices });
const profileBefore = JSON.stringify(d1);
const request = model.requestChange(doctorPortal, 'D1', {
  phone: '90000 00111', email: 'asha.demo@example.invalid', languages: ['Telugu', 'English', 'Hindi'],
  opdHours: 'Monday–Friday · 10:00 AM–2:00 PM', availability: 'away', awayDate: day
}, model.snapshot(requestApi, 'D1'));
assert.equal(request.status, 'pending');
assert.equal(JSON.stringify(d1), profileBefore, 'a pending request cannot change bookings or provider contact details');
assert.equal(canBook(d1), true);
assert.throws(() => model.reviewChange(doctorPortal, request.id, 'approve'), /Administration/);
assert.throws(() => model.requestChange(doctorPortal, 'D1', { phone: '90000 00222' }, model.snapshot(requestApi, 'D1')), /already has a pending/);
model.reviewChange(requestApi, request.id, 'approve', 'Sample update reviewed by administration.');
assert.equal(request.status, 'approved');
assert.equal(d1.phone, '90000 00111');
assert.equal(d1.directory.opdHours, 'Monday–Friday · 10:00 AM–2:00 PM');
assert.equal(d1.status, 'Away');
assert.equal(canBook(d1), false, 'approved away date uses the existing booking guard');
assert.equal(canBook(d1, '2026-12-08'), true, 'an away request affects only the selected date');
assert.equal(JSON.stringify({ visits: requestApi.db.visits, invoices: requestApi.db.invoices }), clinicalBefore, 'review does not alter existing visits or invoiced fees');
assert.throws(() => model.reviewChange(requestApi, request.id, 'approve'), /no longer pending/);

// Stale provider request and edit forms cannot overwrite a later update, including legacy form fields.
const staleApi = fresh(), staleProvider = provider(staleApi);
const staleRequest = model.requestChange(staleProvider, 'D1', { phone: '90000 00333' }, model.snapshot(staleApi, 'D1'));
staleApi.db.doctors[0].phone = '90000 00444';
const changedDoctor = JSON.stringify(staleApi.db.doctors[0]);
assert.throws(() => model.reviewChange(staleApi, staleRequest.id, 'approved'), /changed in another workspace/);
assert.equal(staleRequest.status, 'pending');
assert.equal(JSON.stringify(staleApi.db.doctors[0]), changedDoctor);
assert.throws(() => model.reviewChange(staleApi, staleRequest.id, 'rejected', ''), /reason/);
model.reviewChange(staleApi, staleRequest.id, 'rejected', 'Profile changed; please submit the latest details.');
assert.equal(staleRequest.status, 'rejected');
assert.equal(JSON.stringify(staleApi.db.doctors[0]), changedDoctor, 'rejecting a stale request does not apply its changes');
const staleSnapshot = model.snapshot(staleApi, 'D1');
model.saveProvider(staleApi, 'D1', { languages: ['Telugu', 'English', 'Tamil'] }, staleSnapshot);
assert.throws(() => model.saveProvider(staleApi, 'D1', { phone: '90000 00555' }, staleSnapshot), /changed in another workspace/);
assert.throws(() => model.requestChange(staleProvider, 'D1', { phone: '90000 00555' }, staleSnapshot), /changed in another workspace/);

// Scope and validation prevent accidental cross-provider edits and unsupported fields.
const scopedApi = fresh();
assert.throws(() => model.requestChange(provider(scopedApi, 'D2'), 'D1', { phone: '90000 00666' }, model.snapshot(scopedApi, 'D1')), /own Provider Portal/);
assert.throws(() => model.requestChange(provider(scopedApi), 'D1', { qualification: 'Unsupported credential change' }, model.snapshot(scopedApi, 'D1')), /cannot be changed/);
assert.throws(() => model.saveProvider({ ...scopedApi, workspace: 'front-office' }, 'D1', {}, model.snapshot(scopedApi, 'D1')), /Administration/);
assert.throws(() => model.saveProvider(scopedApi, 'D1', { facilityId: 'F-LOTUS-NELLORE' }, model.snapshot(scopedApi, 'D1')), /internal hospital branch/);
assert.throws(() => model.saveProvider(scopedApi, 'D1', { phone: '123' }, model.snapshot(scopedApi, 'D1')), /10–15 digit/);
assert.throws(() => model.saveProvider(scopedApi, 'D1', { email: 'invalid' }, model.snapshot(scopedApi, 'D1')), /valid email/);
assert.throws(() => model.saveProvider(scopedApi, 'D1', { verification: 'demo-reviewed', source: '' }, model.snapshot(scopedApi, 'D1')), /source or reference/);
assert.throws(() => model.requestChange(provider(scopedApi), 'D1', { availability: 'away', awayDate: '2026-02-30' }, model.snapshot(scopedApi, 'D1')), /valid|future date/);

// An admin edit changes the same doctor record and can restore booking availability.
const beforeFee = d1.fee;
model.saveProvider(requestApi, 'D1', { availability: 'available', awayDate: '', languages: ['Telugu', 'English'] }, model.snapshot(requestApi, 'D1'));
assert.equal(d1.status, 'Available');
assert.equal(d1.awayDate, null);
assert.equal(canBook(d1), true);
assert.equal(d1.fee, beforeFee);

// Referral and network edits have their own revisions; invalid evidence never half-saves.
const referenceApi = fresh();
const referral = referenceApi.db.directory.referrals[0], referralRevision = referral.revision;
model.saveReferral(referenceApi, referral.id, { acceptingReferrals: 'paused' }, referralRevision);
assert.equal(referral.acceptingReferrals, 'paused');
assert.throws(() => model.saveReferral(referenceApi, referral.id, { acceptingReferrals: 'accepting' }, referralRevision), /changed in another workspace/);
assert.throws(() => model.saveReferral(referenceApi, referral.id, { facilityId: 'MISSING' }, referral.revision), /existing facility/);
assert.throws(() => model.saveReferral(referenceApi, referral.id, { languages: [] }, referral.revision), /one to eight languages/);
const countDoctors = referenceApi.db.doctors.length;
const newReferral = model.saveReferral(referenceApi, '', { name: 'Dr. Additional Sample', specialty: 'Cardiology', facilityId: 'F-LOTUS-NELLORE', languages: ['Telugu', 'English'], acceptingReferrals: 'confirm', verification: 'needs-review' });
assert.equal(referenceApi.db.doctors.length, countDoctors);
assert.equal(referenceApi.db.directory.referrals.includes(newReferral), true);
const network = referenceApi.db.directory.networks[0], networkBefore = JSON.stringify(network);
assert.throws(() => model.saveNetwork(referenceApi, network.id, { facilityId: 'MISSING' }, network.revision), /existing facility branch/);
assert.throws(() => model.saveNetwork(referenceApi, network.id, { effectiveTo: '2026-12-01' }, network.revision), /effective date range/);
assert.throws(() => model.saveNetwork(referenceApi, network.id, { source: '' }, network.revision), /source or reference/);
assert.throws(() => model.saveNetwork(referenceApi, network.id, { verifiedOn: '2027-01-01' }, network.revision), /earlier valid date/);
assert.equal(JSON.stringify(network), networkBefore, 'failed edits are atomic');
model.saveNetwork(referenceApi, network.id, { status: 'inactive', effectiveTo: '2026-12-01' }, network.revision);
assert.equal(network.status, 'inactive');
assert.throws(() => model.saveNetwork(referenceApi, network.id, { services: 'Changed' }, 0), /changed in another workspace/);
assert.throws(() => model.saveNetwork({ ...referenceApi, workspace: 'front-office' }, '', {}), /Administration/);

// Assistant checks are deterministic observations, not approvals, merges or external lookups.
const reviewApi = fresh();
reviewApi.db.directory.referrals.push({ ...clone(reviewApi.db.directory.referrals[0]), id: 'REF-99', name: reviewApi.db.doctors[1].name, specialty: reviewApi.db.doctors[1].specialty });
model.requestChange(provider(reviewApi), 'D1', { phone: '90000 00777' }, model.snapshot(reviewApi, 'D1'));
const beforeChecks = JSON.stringify(reviewApi.db), findings = model.checks(reviewApi);
assert.ok(findings.some(item => item.type === 'stale' && item.entityType === 'provider'));
assert.ok(findings.some(item => item.type === 'missing' && item.entityType === 'referral'));
assert.ok(findings.some(item => item.type === 'duplicate'));
assert.ok(findings.some(item => item.type === 'pending'));
assert.equal(JSON.stringify(reviewApi.db), beforeChecks, 'checks never change directory records');
assert.equal(JSON.stringify(model.checks(reviewApi)), JSON.stringify(findings));

console.log('PASS: shared directory migration, request/review handoff, stale edit guards, role scope, booking availability, branch network evidence and deterministic review.');
