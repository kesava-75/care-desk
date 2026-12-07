/* Shared provider directory for the fictional CareDesk demonstration. No registry or payer calls. */
(() => {
  'use strict';

  const clean = value => String(value ?? '').trim();
  const copy = value => JSON.parse(JSON.stringify(value));
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const stamp = () => new Date().toISOString();
  const day = api => api.today ? api.today() : (api.ops || window.CareDeskOps).serviceDate();
  const shift = (api, date, days) => (api.ops || window.CareDeskOps).shiftDate(date, days);
  const doctor = (api, id) => api.db.doctors.find(item => item.id === id);
  const facility = (api, id) => api.db.directory.facilities.find(item => item.id === id);
  const profileFields = ['facilityId', 'qualification', 'registrationCouncil', 'registrationNumber', 'hprId', 'nmrId', 'languages', 'opdHours', 'source', 'verifiedOn', 'verification'];
  const requestFields = ['phone', 'email', 'languages', 'opdHours', 'availability', 'awayDate'];
  const providerFields = [...profileFields, 'phone', 'email', 'availability', 'awayDate'];
  const verifications = ['demo-reviewed', 'needs-review'];
  const writeLog = (api, message) => api.log?.(message, 'provider');

  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + 'T12:00:00Z');
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }
  function text(value, label, limit, required = false) {
    const result = clean(value);
    if (required && result.length < 2) throw Error('Enter ' + label.toLowerCase() + '.');
    if (result.length > limit) throw Error(label + ' must be ' + limit + ' characters or fewer.');
    return result;
  }
  function languages(value) {
    const items = (Array.isArray(value) ? value : clean(value).split(',')).map(clean).filter(Boolean);
    const unique = items.filter((item, index) => items.findIndex(other => other.toLowerCase() === item.toLowerCase()) === index);
    if (!unique.length || unique.length > 8 || unique.some(item => item.length > 40)) throw Error('Enter one to eight languages, separated by commas.');
    return unique;
  }
  function contact(values) {
    const phone = text(values.phone, 'Phone number', 30);
    const email = text(values.email, 'Email', 140);
    if (phone && (!/^[+\d ()-]+$/.test(phone) || phone.replace(/\D/g, '').length < 10 || phone.replace(/\D/g, '').length > 15)) throw Error('Use a 10–15 digit phone number, or leave it blank.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Enter a valid email address, or leave it blank.');
    return { phone, email };
  }
  function verified(values, api, status = values.verification) {
    const source = text(values.source, 'Source or reference', 300);
    const verifiedOn = clean(values.verifiedOn);
    if (verifiedOn && (!validDate(verifiedOn) || verifiedOn > day(api))) throw Error('Use today or an earlier valid date for the last review.');
    if (status === 'demo-reviewed' && (!source || !verifiedOn)) throw Error('Add a source or reference and review date before marking the sample record reviewed.');
    return { source, verifiedOn };
  }
  function requireAdmin(api) {
    if (api.workspace !== 'admin') throw Error('Use Administration to maintain or approve directory records.');
  }
  function requireProvider(api, id) {
    if (api.workspace !== 'provider' || api.ui?.clinician !== id) throw Error('Submit changes from this doctor’s own Provider Portal profile.');
  }
  function requireValues(values, allowed) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw Error('Reopen the directory form and enter the proposed values.');
    if (Object.keys(values).some(key => !allowed.includes(key))) throw Error('This form includes fields that cannot be changed here. Reopen the correct directory form.');
  }
  function requireRevision(record, expected) {
    if (expected === undefined || expected === null || clean(expected) === '' || Number(expected) !== Number(record.revision)) throw Error('This record changed in another workspace. Close and reopen it before saving.');
  }
  function nextId(records, prefix) {
    let value = Math.max(0, ...records.map(item => Number(String(item.id).replace(/^.*-/, '')) || 0)) + 1;
    while (records.some(item => item.id === prefix + value)) value++;
    return prefix + value;
  }

  function seed(api) {
    const today = day(api), recent = shift(api, today, -14), old = shift(api, today, -120);
    const hospital = clean(api.db.settings?.hospitalName) || 'Meadow Hospital';
    return {
      version: 1,
      facilities: [
        { id: 'F-MEADOW-NELLORE', name: hospital + ' · Nellore', city: 'Nellore', district: 'SPSR Nellore', kind: 'internal', hfrId: '', source: 'Fictional hospital branch register', verifiedOn: recent },
        { id: 'F-MEADOW-KAVALI', name: hospital + ' · Kavali', city: 'Kavali', district: 'SPSR Nellore', kind: 'internal', hfrId: '', source: 'Fictional hospital branch register', verifiedOn: recent },
        { id: 'F-LOTUS-NELLORE', name: 'Demo Lotus Heart Centre', city: 'Nellore', district: 'SPSR Nellore', kind: 'referral', hfrId: '', source: 'Fictional referral network', verifiedOn: recent },
        { id: 'F-HARBOUR-ONGOLE', name: 'Demo Harbour Specialty Clinic', city: 'Ongole', district: 'Prakasam', kind: 'referral', hfrId: '', source: 'Fictional referral network', verifiedOn: old },
        { id: 'F-PALM-TIRUPATI', name: 'Demo Palm Children’s Centre', city: 'Tirupati', district: 'Tirupati', kind: 'referral', hfrId: '', source: 'Fictional referral network', verifiedOn: recent }
      ],
      referrals: [
        { id: 'REF-1', name: 'Dr. Leela Vardhan', specialty: 'Cardiology', facilityId: 'F-LOTUS-NELLORE', qualification: 'MD, DM · fictional sample', languages: ['Telugu', 'English'], phone: '90000 00101', email: 'leela@example.invalid', acceptingReferrals: 'accepting', source: 'Fictional referral desk confirmation', verifiedOn: recent, verification: 'demo-reviewed', revision: 0 },
        { id: 'REF-2', name: 'Dr. Sanjay Kiran', specialty: 'Neurology', facilityId: 'F-HARBOUR-ONGOLE', qualification: 'MD, DM · fictional sample', languages: ['Telugu', 'English', 'Hindi'], phone: '90000 00102', email: '', acceptingReferrals: 'confirm', source: 'Fictional referral desk register', verifiedOn: old, verification: 'needs-review', revision: 0 },
        { id: 'REF-3', name: 'Dr. Renu Iyer', specialty: 'Pediatrics', facilityId: 'F-PALM-TIRUPATI', qualification: 'MD Pediatrics · fictional sample', languages: ['Telugu', 'English', 'Tamil'], phone: '90000 00103', email: 'renu@example.invalid', acceptingReferrals: 'accepting', source: 'Fictional referral desk confirmation', verifiedOn: recent, verification: 'demo-reviewed', revision: 0 },
        { id: 'REF-4', name: 'Dr. Vivek Prasad', specialty: 'Orthopedics', facilityId: 'F-HARBOUR-ONGOLE', qualification: 'MS Orthopedics · fictional sample', languages: ['Telugu', 'English'], phone: '', email: '', acceptingReferrals: 'paused', source: '', verifiedOn: '', verification: 'needs-review', revision: 0 }
      ],
      networks: [
        { id: 'NET-1', facilityId: 'F-MEADOW-NELLORE', payer: 'Sample private insurer / TPA', route: 'private', product: 'Illustrative hospital plan', services: 'General Medicine and Cardiology · sample inpatient episodes', status: 'demo-reviewed', effectiveFrom: shift(api, today, -60), effectiveTo: shift(api, today, 305), source: 'Fictional hospital contract register; no payer connection', verifiedOn: recent, revision: 0 },
        { id: 'NET-2', facilityId: 'F-MEADOW-NELLORE', payer: 'Dr NTR Vaidya Seva / AB PM-JAY · demo', route: 'scheme', product: 'Illustrative AP package; applicability requires confirmation', services: 'Sample inpatient treatment episode', status: 'demo-reviewed', effectiveFrom: shift(api, today, -60), effectiveTo: shift(api, today, 305), source: 'Fictional AP empanelment example; no Trust connection', verifiedOn: recent, revision: 0 },
        { id: 'NET-3', facilityId: 'F-LOTUS-NELLORE', payer: 'Sample private insurer / TPA', route: 'private', product: 'Illustrative specialist hospital plan', services: 'Cardiology · sample inpatient episodes', status: 'demo-reviewed', effectiveFrom: shift(api, today, -30), effectiveTo: shift(api, today, 335), source: 'Fictional referral desk network check', verifiedOn: recent, revision: 0 },
        { id: 'NET-4', facilityId: 'F-MEADOW-KAVALI', payer: 'Dr NTR Vaidya Seva / AB PM-JAY · demo', route: 'scheme', product: 'Sample package scope awaiting review', services: 'Confirm branch and service participation', status: 'needs-review', effectiveFrom: shift(api, today, -150), effectiveTo: '', source: 'Fictional pending branch review', verifiedOn: old, revision: 0 },
        { id: 'NET-5', facilityId: 'F-HARBOUR-ONGOLE', payer: 'Sample private insurer / TPA', route: 'private', product: 'Illustrative former network arrangement', services: 'Neurology · historical example', status: 'inactive', effectiveFrom: shift(api, today, -400), effectiveTo: shift(api, today, -35), source: 'Fictional expired agreement; not current participation', verifiedOn: shift(api, today, -35), revision: 0 }
      ],
      changes: []
    };
  }
  function normalize(api) {
    const defaults = seed(api);
    if (!api.db.directory || typeof api.db.directory !== 'object' || Array.isArray(api.db.directory)) api.db.directory = {};
    const directory = api.db.directory;
    if (!directory.version) directory.version = 1;
    for (const key of ['facilities', 'referrals', 'networks', 'changes']) if (!Array.isArray(directory[key])) directory[key] = copy(defaults[key]);
    const initial = {
      D1: ['Dr. Asha Menon', 'MD General Medicine · fictional sample'],
      D2: ['Dr. Vikram Rao', 'MD, DM Cardiology · fictional sample'],
      D3: ['Dr. Neha Shah', 'MD Pediatrics · fictional sample'],
      D4: ['Dr. Arun Thomas', 'MS Orthopedics · fictional sample']
    };
    for (const d of api.db.doctors) {
      const isSample = initial[d.id]?.[0] === d.name;
      const values = {
        facilityId: directory.facilities.find(item => item.id === 'F-MEADOW-NELLORE')?.id || directory.facilities.find(item => item.kind === 'internal')?.id || '',
        qualification: isSample ? initial[d.id][1] : '', registrationCouncil: isSample ? 'Andhra Pradesh · fictional example' : '',
        registrationNumber: isSample ? 'DEMO-REG-' + d.id : '', hprId: '', nmrId: '', languages: ['Telugu', 'English'],
        opdHours: 'Monday–Saturday · 9:00 AM–1:00 PM', source: 'Hospital demo roster',
        verifiedOn: isSample ? shift(api, day(api), d.id === 'D4' ? -110 : -14) : '',
        verification: isSample && d.id !== 'D4' ? 'demo-reviewed' : 'needs-review', revision: 0
      };
      if (!d.directory || typeof d.directory !== 'object' || Array.isArray(d.directory)) d.directory = {};
      for (const [key, value] of Object.entries(values)) if (d.directory[key] === undefined) d.directory[key] = copy(value);
      if (!Array.isArray(d.directory.languages)) d.directory.languages = [];
      if (!Number.isInteger(d.directory.revision) || d.directory.revision < 0) d.directory.revision = 0;
    }
    for (const list of [directory.referrals, directory.networks]) for (const record of list) if (!Number.isInteger(record.revision) || record.revision < 0) record.revision = 0;
  }

  const getProfile = (api, id) => doctor(api, id)?.directory || null;
  function snapshot(api, id) {
    const d = doctor(api, id);
    if (!d) return '';
    return JSON.stringify({ id: d.id, name: d.name, specialty: d.specialty, room: d.room, fee: d.fee, phone: d.phone || '', email: d.email || '', active: d.active !== false, status: d.status || '', awayDate: d.awayDate || '', directory: d.directory || null });
  }
  function currentProvider(d) {
    return { ...d.directory, phone: d.phone || '', email: d.email || '', availability: d.status === 'Away' ? 'away' : 'available', awayDate: d.awayDate || '' };
  }
  function providerValues(api, d, values) {
    const next = { ...currentProvider(d), ...values };
    const branch = facility(api, clean(next.facilityId));
    if (!branch || branch.kind !== 'internal') throw Error('Select an internal hospital branch for this provider.');
    const verification = clean(next.verification);
    if (!verifications.includes(verification)) throw Error('Choose a valid sample review status.');
    const availability = clean(next.availability).toLowerCase();
    if (!['available', 'away'].includes(availability)) throw Error('Choose available or away for the proposed availability.');
    const awayDate = availability === 'away' ? clean(next.awayDate) : '';
    if (availability === 'away' && (!validDate(awayDate) || awayDate < day(api))) throw Error('Choose today or a future date for an away request.');
    return {
      facilityId: branch.id, qualification: text(next.qualification, 'Qualifications', 180),
      registrationCouncil: text(next.registrationCouncil, 'Registration council', 100), registrationNumber: text(next.registrationNumber, 'Registration number', 80),
      hprId: text(next.hprId, 'HPR identifier', 80), nmrId: text(next.nmrId, 'NMR identifier', 80),
      languages: languages(next.languages), opdHours: text(next.opdHours, 'OPD hours', 180),
      ...contact(next), ...verified(next, api), verification, availability, awayDate
    };
  }
  function applyProvider(api, d, values) {
    for (const key of profileFields) d.directory[key] = copy(values[key]);
    d.phone = values.phone; d.email = values.email;
    if (values.availability === 'away') { d.status = 'Away'; d.awayDate = values.awayDate; }
    else { if (d.status === 'Away') d.status = 'Available'; d.awayDate = null; }
    d.directory.revision++;
  }
  function assertSnapshot(api, id, expected) {
    if (!expected || expected !== snapshot(api, id)) throw Error('This provider changed in another workspace. Close and reopen the profile before saving or reviewing changes.');
  }
  function saveProvider(api, id, values, expectedSnapshot) {
    requireAdmin(api); requireValues(values, providerFields);
    const d = doctor(api, id);
    if (!d?.directory) throw Error('This provider is no longer available.');
    assertSnapshot(api, id, expectedSnapshot);
    const next = providerValues(api, d, values);
    applyProvider(api, d, next);
    writeLog(api, d.name + ' · shared directory profile updated (demo).');
    return d;
  }

  function saveReferral(api, id, values, expectedRevision) {
    requireAdmin(api);
    const fields = ['name', 'specialty', 'facilityId', 'qualification', 'languages', 'phone', 'email', 'acceptingReferrals', 'source', 'verifiedOn', 'verification'];
    requireValues(values, fields);
    const existing = id ? api.db.directory.referrals.find(item => item.id === id) : null;
    if (id && !existing) throw Error('This referral provider is no longer available.');
    if (existing) requireRevision(existing, expectedRevision);
    const next = { phone: '', email: '', qualification: '', source: '', verifiedOn: '', verification: 'needs-review', acceptingReferrals: 'confirm', ...existing, ...values };
    if (!facility(api, clean(next.facilityId))) throw Error('Select an existing facility for this referral provider.');
    if (!['accepting', 'confirm', 'paused'].includes(next.acceptingReferrals)) throw Error('Choose a valid referral availability status.');
    if (!verifications.includes(next.verification)) throw Error('Choose a valid sample review status.');
    const record = {
      id: existing?.id || nextId(api.db.directory.referrals, 'REF-'), name: text(next.name, 'Provider name', 90, true), specialty: text(next.specialty, 'Specialty', 90, true),
      facilityId: clean(next.facilityId), qualification: text(next.qualification, 'Qualifications', 180), languages: languages(next.languages),
      ...contact(next), acceptingReferrals: next.acceptingReferrals, ...verified(next, api), verification: next.verification,
      revision: existing ? existing.revision + 1 : 0
    };
    if (existing) Object.assign(existing, record); else api.db.directory.referrals.push(record);
    writeLog(api, record.name + ' · referral directory ' + (existing ? 'updated' : 'record added') + ' (demo).');
    return existing || record;
  }
  function saveNetwork(api, id, values, expectedRevision) {
    requireAdmin(api);
    const fields = ['facilityId', 'payer', 'route', 'product', 'services', 'status', 'effectiveFrom', 'effectiveTo', 'source', 'verifiedOn'];
    requireValues(values, fields);
    const existing = id ? api.db.directory.networks.find(item => item.id === id) : null;
    if (id && !existing) throw Error('This network record is no longer available.');
    if (existing) requireRevision(existing, expectedRevision);
    const next = { product: '', services: '', status: 'needs-review', effectiveFrom: '', effectiveTo: '', source: '', verifiedOn: '', ...existing, ...values };
    if (!facility(api, clean(next.facilityId))) throw Error('Select an existing facility branch for this network record.');
    if (!['private', 'scheme'].includes(next.route)) throw Error('Choose private / TPA or government scheme.');
    if (![...verifications, 'inactive'].includes(next.status)) throw Error('Choose a valid network review status.');
    const effectiveFrom = clean(next.effectiveFrom), effectiveTo = clean(next.effectiveTo), today = day(api);
    if (!validDate(effectiveFrom)) throw Error('Enter a valid start date for the sample arrangement.');
    if (effectiveTo && (!validDate(effectiveTo) || effectiveTo < effectiveFrom)) throw Error('The end date must be valid and on or after the start date.');
    if (next.status === 'demo-reviewed' && (effectiveFrom > today || (effectiveTo && effectiveTo < today))) throw Error('A reviewed current network record must be in its effective date range. Use needs review or inactive for this arrangement.');
    const record = {
      id: existing?.id || nextId(api.db.directory.networks, 'NET-'), facilityId: clean(next.facilityId), payer: text(next.payer, 'Payer or scheme', 140, true),
      route: next.route, product: text(next.product, 'Product, plan or package', 180, true), services: text(next.services, 'Services or package scope', 300, true),
      status: next.status, effectiveFrom, effectiveTo, ...verified(next, api, next.status), revision: existing ? existing.revision + 1 : 0
    };
    if (existing) Object.assign(existing, record); else api.db.directory.networks.push(record);
    writeLog(api, record.payer + ' · branch network record ' + (existing ? 'updated' : 'added') + ' (demo; not patient authorization).');
    return existing || record;
  }

  function requestChange(api, id, values, expectedSnapshot) {
    requireProvider(api, id); requireValues(values, requestFields);
    const d = doctor(api, id);
    if (!d?.directory) throw Error('This provider is no longer available.');
    assertSnapshot(api, id, expectedSnapshot);
    if (api.db.directory.changes.some(item => item.doctorId === id && item.status === 'pending')) throw Error('This provider already has a pending change request. Ask Administration to review it first.');
    const next = providerValues(api, d, values), current = currentProvider(d), changes = {};
    for (const key of requestFields) if ((own(values, key) || key === 'awayDate') && JSON.stringify(next[key]) !== JSON.stringify(current[key])) changes[key] = copy(next[key]);
    if (!Object.keys(changes).length) throw Error('Change at least one profile or availability field before submitting.');
    const record = { id: nextId(api.db.directory.changes, 'CHG-'), doctorId: id, changes, baseSnapshot: expectedSnapshot, status: 'pending', requestedAt: stamp(), reviewedAt: null, reviewNote: '' };
    api.db.directory.changes.unshift(record);
    writeLog(api, d.name + ' · requested directory changes for administrator review.');
    return record;
  }
  function reviewChange(api, id, decision, reason = '') {
    requireAdmin(api);
    const record = api.db.directory.changes.find(item => item.id === id);
    if (!record || record.status !== 'pending') throw Error('This change request is no longer pending. Refresh the directory.');
    const outcome = { approve: 'approved', approved: 'approved', reject: 'rejected', rejected: 'rejected' }[decision];
    if (!outcome) throw Error('Choose approve or reject for this change request.');
    const reviewNote = text(reason, 'Review note', 500);
    if (outcome === 'rejected' && reviewNote.length < 3) throw Error('Add a brief reason for rejecting this request.');
    const d = doctor(api, record.doctorId);
    if (outcome === 'approved') {
      if (!d?.directory) throw Error('This provider is no longer available. Reject this request with an explanation.');
      assertSnapshot(api, record.doctorId, record.baseSnapshot);
      requireValues(record.changes, requestFields);
      const next = providerValues(api, d, record.changes);
      applyProvider(api, d, next);
    }
    record.status = outcome; record.reviewedAt = stamp(); record.reviewNote = reviewNote;
    writeLog(api, (d?.name || record.doctorId) + ' · directory change request ' + outcome + ' by Administration.');
    return record;
  }

  function checks(api) {
    const results = [], today = day(api), threshold = shift(api, today, -90);
    const add = (type, entityType, entityId, title, detail) => results.push({ id: type + '-' + entityType + '-' + entityId, type, title, detail, entityType, entityId });
    const evidence = (record, entityType, id, label) => {
      if (!clean(record.source) || !validDate(clean(record.verifiedOn))) add('missing', entityType, id, label + ' needs a source or review date', 'Record a source and the date staff reviewed this fictional example. No external lookup has occurred.');
      else if (record.verifiedOn < threshold) add('stale', entityType, id, label + ' was reviewed over 90 days ago', 'Reconfirm the source, practice affiliation and relevant details. The 90-day threshold is a demo review rule.');
      else if (record.verification === 'needs-review' || record.status === 'needs-review') add('missing', entityType, id, label + ' is awaiting review', 'An administrator must review the sample evidence before changing the review status.');
    };
    for (const d of api.db.doctors) {
      const p = d.directory || {};
      evidence(p, 'provider', d.id, d.name);
      if (!facility(api, p.facilityId)) add('missing', 'provider', d.id, d.name + ' needs a valid branch', 'Choose an existing internal facility.');
      if (!clean(p.registrationNumber) || !clean(p.registrationCouncil)) results.push({ id: 'credential-provider-' + d.id, type: 'missing', entityType: 'provider', entityId: d.id, title: d.name + ' has incomplete credential details', detail: 'Add a fictional registration reference for the demo. Actual council or registry verification is not connected.' });
    }
    for (const r of api.db.directory.referrals) {
      evidence(r, 'referral', r.id, r.name);
      if (!facility(api, r.facilityId)) add('missing', 'referral', r.id, r.name + ' needs a valid facility', 'Confirm the practice location before using this referral record.');
    }
    for (const n of api.db.directory.networks) {
      if (n.status === 'inactive') continue;
      evidence(n, 'network', n.id, n.payer);
      if (!facility(api, n.facilityId)) add('missing', 'network', n.id, n.payer + ' needs a valid branch', 'Network participation belongs to a specific existing facility branch.');
      if ((n.effectiveTo && n.effectiveTo < today) || n.effectiveFrom > today) results.push({ id: 'dates-network-' + n.id, type: 'stale', entityType: 'network', entityId: n.id, title: n.payer + ' is outside its effective dates', detail: 'Review its current status. This sample record never establishes patient eligibility or authorization.' });
    }
    const key = value => clean(value).toLowerCase().replace(/^dr\.?\s*/, '').replace(/[^\p{L}\p{N}]+/gu, '');
    const candidates = [
      ...api.db.doctors.map(d => ({ id: d.id, name: d.name, specialty: d.specialty, entityType: 'provider' })),
      ...api.db.directory.referrals.map(r => ({ id: r.id, name: r.name, specialty: r.specialty, entityType: 'referral' }))
    ];
    for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i], b = candidates[j];
      if (key(a.name) && key(a.name) === key(b.name) && key(a.specialty) === key(b.specialty)) results.push({ id: 'duplicate-' + a.id + '-' + b.id, type: 'duplicate', entityType: b.entityType, entityId: b.id, title: 'Possible duplicate: ' + b.name, detail: 'Name and specialty also match ' + a.id + '. Compare identifiers and locations; this is a suggestion and no records were merged.' });
    }
    for (const change of api.db.directory.changes.filter(item => item.status === 'pending')) {
      const d = doctor(api, change.doctorId), stale = snapshot(api, change.doctorId) !== change.baseSnapshot;
      add('pending', 'change', change.id, (d?.name || change.doctorId) + ' has a pending change request', stale ? 'The provider profile changed after this request. Approval is blocked; reject it with a note and request a fresh submission.' : 'Review the proposed values in Administration. The shared provider record is unchanged until approval.');
    }
    return results;
  }

  window.CareDeskDirectoryData = { normalize, getProfile, snapshot, saveProvider, saveReferral, saveNetwork, requestChange, reviewChange, checks };
})();
