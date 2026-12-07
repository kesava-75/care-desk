/* CareDesk Andhra Pradesh demo operations. All payer decisions are simulations. */
(() => {
  'use strict';
  const PHASES = ['preauth', 'discharge'];
  const clean = value => String(value ?? '').trim();
  const now = () => new Date().toISOString();
  const clone = value => JSON.parse(JSON.stringify(value));
  const serviceDate = (value = new Date()) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type).value).join('-');
  };
  const shiftDate = (value, days) => {
    const d = new Date(value + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const caseId = (route, n) => (route === 'government' ? 'AP-' : 'PR-') + n;
  const getCase = (a, id) => a.db.insuranceCases.find(c => c.id === id);
  const required = (c, phase) => c.documents.filter(d => d.phase === phase);
  const unresolved = (c, phase) => required(c, phase).filter(d => d.status !== 'reviewed');
  const roleName = owner => ({ patient: 'Patient / attendant', doctor: 'Treating doctor', billing: 'Billing team', coordinator: 'Insurance coordinator' }[owner] || owner);
  const log = (a, c, message, actor = 'Insurance coordinator') => {
    c.updatedAt = now();
    c.revision = (c.revision || 0) + 1;
    c.timeline.unshift({ at: c.updatedAt, message, actor });
    if (a.log) a.log(c.id + ' · ' + message, 'insurance');
  };
  const profileFor = (a, route) => a.db.payerProfiles.find(p => p.route === route);
  function baseDocuments(route) {
    return [
      { id: 'identity', label: route === 'government' ? 'Sample beneficiary verification record' : 'Sample policy / member record', owner: 'patient', phase: 'preauth' },
      { id: 'clinical', label: 'Doctor-reviewed clinical evidence', owner: 'doctor', phase: 'preauth' },
      { id: 'estimate', label: route === 'government' ? 'Sample package and cost worksheet' : 'Sample itemized cost estimate', owner: 'billing', phase: 'preauth' },
      { id: 'discharge-summary', label: 'Doctor-reviewed discharge summary', owner: 'doctor', phase: 'discharge' },
      { id: 'final-bill', label: 'Sample final bill', owner: 'billing', phase: 'discharge' }
    ].map(d => ({ ...d, status: 'missing', note: '', revision: 0, updatedAt: null }));
  }
  function makeCase(a, values, id) {
    const v = a.db.visits.find(x => x.id === values.visitId);
    if (!v) throw Error('Select an existing visit for this insurance case.');
    if (['cancelled', 'no-show'].includes(v.status)) throw Error('Select an active or completed visit for this sample insurance case.');
    const route = values.route;
    if (!['private', 'government'].includes(route)) throw Error('Select a private or government funding route.');
    const amount = Number(values.requestedAmount);
    if (!Number.isInteger(amount) || amount <= 0 || amount > 10000000) throw Error('Enter a sample requested amount from ₹1 to ₹1,00,00,000 in whole rupees.');
    const profile = profileFor(a, route);
    const time = now();
    return {
      id, patientId: v.patientId, visitId: v.id, doctorId: v.doctorId, route,
      payerName: clean(values.payerName) || (route === 'government' ? 'Dr NTR Vaidya Seva / AB PM-JAY — AP' : 'Sample private insurer / TPA'),
      programme: route === 'government' ? 'Dr NTR Vaidya Seva / AB PM-JAY — Andhra Pradesh' : 'Private insurance / TPA',
      memberId: clean(values.memberId) || 'DEMO-' + id,
      packageLabel: clean(values.packageLabel) || 'Illustrative treatment episode — verify applicable package',
      ruleVersion: profile.version, ruleEffectiveDate: profile.effectiveDate,
      requirementsNote: profile.requirementsNote, sourceUrl: profile.sourceUrl,
      owner: profile.coordinator || a.db.settings.coordinatorName,
      requestedAmount: amount, createdAt: time, updatedAt: time, revision: 0,
      eligibility: { status: 'pending', reference: '', verifiedAt: null },
      preauth: { status: 'draft', reference: '', submittedAt: null, approvedAmount: 0, conditions: '' },
      discharge: { status: 'not-started', reference: '', submittedAt: null },
      claim: { status: 'not-started', reference: '', submittedAt: null, paidAmount: 0 },
      documents: baseDocuments(route), tasks: [], timeline: [{ at: time, message: 'Fictional insurance case created.', actor: 'Demo setup' }],
      assistantReview: null
    };
  }
  function createCase(a, values) {
    if (a.db.insuranceCases.some(c => c.visitId === values.visitId && c.preauth.status !== 'declined' && c.claim.status !== 'paid')) {
      throw Error('This visit already has an open insurance case. Continue that case to avoid duplicate funding requests.');
    }
    let n = Math.max(100, ...a.db.insuranceCases.map(c => Number(c.id.replace(/\D/g, '')) || 0)) + 1;
    while (getCase(a, caseId(values.route, n))) n++;
    const c = makeCase(a, values, caseId(values.route, n));
    a.db.insuranceCases.unshift(c);
    log(a, c, 'Case opened with a snapshot of ' + c.ruleVersion + '.');
    return c;
  }
  function currentPhase(c) {
    return c.discharge.status === 'not-started' ? 'preauth' : 'discharge';
  }
  function review(c, a) {
    const phase = currentPhase(c);
    const issues = [];
    if (c.eligibility.status !== 'verified') issues.push({ text: 'Record the simulated coverage / beneficiary verification.', owner: 'coordinator', documentId: '' });
    unresolved(c, phase).forEach(d => issues.push({ text: d.status === 'received' ? 'Review the received document: ' + d.label : 'Provide ' + d.label.toLowerCase() + '.', owner: d.status === 'received' ? 'coordinator' : d.owner, documentId: d.id }));
    if (!a.db.doctors.some(d => d.id === c.doctorId)) issues.push({ text: 'Assign an available treating doctor.', owner: 'coordinator', documentId: '' });
    return issues;
  }
  function ensureTasks(c) {
    unresolved(c, currentPhase(c)).forEach(d => {
      if (c.tasks.some(t => t.documentId === d.id && t.status === 'open')) return;
      c.tasks.push({ id: c.id + '-T' + (c.tasks.length + 1), documentId: d.id, label: d.label, owner: d.owner, doctorId: c.doctorId, status: 'open', response: '', revision: 0, createdAt: now() });
    });
  }
  function completeTasks(c, documentId, response) {
    c.tasks.filter(t => t.documentId === documentId && t.status === 'open').forEach(t => {
      t.status = 'completed'; t.response = response; t.completedAt = now(); t.revision++;
    });
  }
  function summary(c, a) {
    const phase = currentPhase(c);
    const missing = unresolved(c, phase);
    let label, tone, owner, nextAction;
    if (c.claim.status === 'paid') {
      label = 'Payment recorded'; tone = 'teal'; owner = 'Finance'; nextAction = 'Review the simulated settlement record.';
    } else if (c.claim.status === 'submitted') {
      label = 'Settlement pending'; tone = 'blue'; owner = 'Payer'; nextAction = 'Await the simulated claim payment.';
    } else if (c.discharge.status === 'approved') {
      label = 'Ready for claim'; tone = 'teal'; owner = 'Billing team'; nextAction = 'Review and submit the sample claim.';
    } else if (c.discharge.status === 'submitted') {
      label = 'Discharge authorization pending'; tone = 'blue'; owner = 'Payer'; nextAction = 'Await the simulated final authorization.';
    } else if (c.preauth.status === 'declined') {
      label = 'Authorization declined'; tone = 'rose'; owner = c.owner; nextAction = 'Review the recorded reason and discuss the next funding step.';
    } else if (c.preauth.status === 'submitted') {
      label = 'Awaiting payer decision'; tone = 'blue'; owner = 'Payer'; nextAction = 'Simulate an authorization, query or decline.';
    } else if (c.preauth.status === 'approved' && c.discharge.status === 'not-started') {
      label = 'Preauthorization received'; tone = 'teal'; owner = c.owner; nextAction = 'Review conditions, then start discharge documentation when appropriate.';
    } else if (c.preauth.status === 'query' && missing.length) {
      label = 'Query received'; tone = 'amber'; owner = roleName(missing[0].owner); nextAction = 'Respond to the outstanding payer question.';
    } else if (missing.some(d => d.owner === 'doctor' && d.status !== 'received')) {
      label = 'Awaiting doctor'; tone = 'amber'; owner = 'Treating doctor'; nextAction = 'Complete the clinical documentation task in the Provider Portal.';
    } else if (missing.length) {
      label = missing.some(d => d.status === 'received') ? 'Needs document review' : 'Needs documents'; tone = 'amber'; owner = roleName(missing[0].status === 'received' ? 'coordinator' : missing[0].owner); nextAction = missing[0].label;
    } else if (c.eligibility.status !== 'verified') {
      label = 'Verification needed'; tone = 'amber'; owner = c.owner; nextAction = 'Record simulated beneficiary / policy verification.';
    } else {
      label = 'Ready to submit'; tone = 'teal'; owner = c.owner; nextAction = phase === 'preauth' ? 'Review and submit the sample preauthorization packet.' : 'Review and submit the sample discharge packet.';
    }
    return { label, tone, owner, nextAction, phase, missing };
  }
  function checkSubmission(c, phase, payload) {
    if (payload.confirmed !== true) throw Error('Confirm that you reviewed the sample packet before submitting.');
    if (c.eligibility.status !== 'verified') throw Error('Complete simulated coverage verification first.');
    if (unresolved(c, phase).length) throw Error('Complete and review every required document for this stage.');
  }
  function assertDesk(a) {
    if (a.workspace && a.workspace !== 'front-office') throw Error('Use the Front Office Insurance Desk for this action.');
  }
  function act(a, id, action, payload = {}) {
    const c = getCase(a, id);
    if (!c) throw Error('This insurance case is no longer available.');
    if (action !== 'doctor-response') assertDesk(a);
    const doc = payload.documentId ? c.documents.find(d => d.id === payload.documentId) : null;
    if (['attach', 'review-document', 'doctor-response'].includes(action) && !doc) throw Error('This document requirement is no longer available.');
    if (['attach', 'review-document', 'doctor-response'].includes(action)) {
      if (c.claim.status === 'paid' || c.preauth.status === 'declined') throw Error('This case is closed for documentation changes.');
      if (doc.phase !== currentPhase(c)) throw Error('This document belongs to a different case stage.');
      if (['submitted', 'approved'].includes(c[doc.phase].status)) throw Error('This packet is already submitted. Review its recorded response before making another change.');
    }
    if (action === 'assistant') {
      const items = review(c, a);
      ensureTasks(c);
      c.assistantReview = { at: now(), items: clone(items), summary: items.length ? items.length + ' item' + (items.length === 1 ? '' : 's') + ' need attention. Tasks are assigned to the responsible team.' : 'Required evidence is reviewed. The coordinator can review the packet for the next step.' };
      log(a, c, 'Workflow assistant checked the current requirements and assigned outstanding tasks.', 'Simulated workflow assistant');
    } else if (action === 'verify') {
      if (c.eligibility.status === 'verified') throw Error('Simulated coverage verification is already recorded.');
      c.eligibility = { status: 'verified', reference: 'DEMO-ELIG-' + c.id, verifiedAt: now(), source: 'Simulated response; no external lookup' };
      log(a, c, 'Simulated beneficiary / coverage verification recorded. This is not authorization.');
    } else if (action === 'attach') {
      if (doc.owner === 'doctor') throw Error('The treating doctor must provide this document in the Provider Portal.');
      if (doc.status !== 'missing') throw Error('This sample document is already available.');
      doc.status = 'received'; doc.note = clean(payload.note) || 'Fictional sample document supplied for this demonstration.'; doc.revision++; doc.updatedAt = now();
      log(a, c, 'Sample document added: ' + doc.label + '.');
    } else if (action === 'review-document') {
      if (doc.owner === 'doctor') throw Error('Clinical documentation must be reviewed by the treating doctor.');
      if (doc.status !== 'received') throw Error('Add the sample document before reviewing it.');
      doc.status = 'reviewed'; doc.revision++; doc.updatedAt = now(); completeTasks(c, doc.id, doc.note);
      log(a, c, 'Document reviewed: ' + doc.label + '.');
    } else if (action === 'doctor-response') {
      if (a.workspace && a.workspace !== 'provider') throw Error('Open the Provider Portal to respond as the treating doctor.');
      if (payload.doctorId !== c.doctorId || (a.ui?.clinician && a.ui.clinician !== c.doctorId)) throw Error('This task belongs to another treating doctor.');
      if (doc.owner !== 'doctor') throw Error('This requirement is assigned to another team.');
      if (Number(payload.revision) !== Number(doc.revision)) throw Error('This document changed in another workspace. Reopen the task and review its latest version.');
      if (doc.status === 'reviewed') throw Error('This clinical response has already been completed.');
      const response = clean(payload.response);
      if (response.length < 10) throw Error('Enter a clinical documentation response of at least 10 characters. Use fictional information only.');
      if (response.length > 6000) throw Error('Keep the sample response within 6,000 characters.');
      doc.status = 'reviewed'; doc.note = response; doc.revision++; doc.updatedAt = now();
      completeTasks(c, doc.id, response);
      log(a, c, 'Treating doctor completed: ' + doc.label + '.', a.db.doctors.find(d => d.id === c.doctorId)?.name || 'Treating doctor');
    } else if (action === 'submit-preauth') {
      if (!['draft', 'query'].includes(c.preauth.status)) throw Error('The preauthorization request is already submitted or decided.');
      checkSubmission(c, 'preauth', payload);
      c.preauth.status = 'submitted'; c.preauth.submittedAt = now(); c.preauth.reference = 'DEMO-PRE-' + c.id + '-' + (c.revision + 1);
      log(a, c, 'Preauthorization packet submitted in simulation. Acknowledgment ' + c.preauth.reference + '.');
    } else if (action === 'payer-query') {
      if (c.preauth.status !== 'submitted') throw Error('Submit the preauthorization packet before simulating a query.');
      const n = c.documents.filter(d => d.id.startsWith('query-')).length + 1;
      const query = clean(payload.reason) || 'Please clarify the clinical evidence supporting the requested treatment in this fictional case.';
      c.preauth.status = 'query'; c.preauth.query = query; c.preauth.respondedAt = now();
      c.documents.push({ id: 'query-' + n, label: 'Payer query: clinical clarification ' + n, phase: 'preauth', owner: 'doctor', status: 'missing', note: '', request: query, revision: 0, updatedAt: null });
      ensureTasks(c);
      log(a, c, 'Simulated payer query: ' + query, 'Simulated payer');
    } else if (action === 'payer-approve') {
      if (c.preauth.status !== 'submitted') throw Error('An acknowledged request is needed before recording a simulated decision.');
      const amount = payload.amount === undefined || payload.amount === '' ? c.requestedAmount : Number(payload.amount);
      if (!Number.isInteger(amount) || amount <= 0 || amount > c.requestedAmount) throw Error('Enter a simulated approved amount between ₹1 and the requested amount.');
      c.preauth.status = 'approved'; c.preauth.approvedAmount = amount; c.preauth.decisionAt = now();
      c.preauth.decisionReference = 'DEMO-AUTH-' + c.id;
      c.preauth.conditions = clean(payload.conditions) || 'Fictional decision for this demo episode. Final authorization and claim payment are separate steps.';
      log(a, c, 'Simulated preauthorization received for ₹' + amount.toLocaleString('en-IN') + '. Payment has not been received.', 'Simulated payer');
    } else if (action === 'payer-decline') {
      if (c.preauth.status !== 'submitted') throw Error('Submit a request before simulating a declined decision.');
      const reason = clean(payload.reason);
      if (reason.length < 5) throw Error('Enter the reason for this simulated declined decision.');
      c.preauth.status = 'declined'; c.preauth.reason = reason; c.preauth.decisionAt = now();
      log(a, c, 'Simulated authorization declined: ' + reason, 'Simulated payer');
    } else if (action === 'prepare-discharge') {
      if (c.preauth.status !== 'approved') throw Error('Record preauthorization before starting this sample discharge workflow.');
      if (c.discharge.status !== 'not-started') throw Error('Discharge documentation is already underway.');
      c.discharge.status = 'draft'; ensureTasks(c);
      log(a, c, 'Discharge documentation started. Clinical visit status remains independent.');
    } else if (action === 'submit-discharge') {
      if (c.preauth.status !== 'approved' || c.discharge.status !== 'draft') throw Error('Prepare the discharge packet before submitting it.');
      checkSubmission(c, 'discharge', payload);
      c.discharge.status = 'submitted'; c.discharge.submittedAt = now(); c.discharge.reference = 'DEMO-DIS-' + c.id;
      log(a, c, 'Discharge authorization requested in simulation. Acknowledgment ' + c.discharge.reference + '.');
    } else if (action === 'discharge-approve') {
      if (c.discharge.status !== 'submitted') throw Error('Submit the discharge packet before simulating final authorization.');
      c.discharge.status = 'approved'; c.discharge.decisionAt = now(); c.discharge.approvedAmount = c.preauth.approvedAmount;
      c.discharge.decisionReference = 'DEMO-FINAL-' + c.id;
      log(a, c, 'Simulated final authorization recorded. Claim payment is still outstanding.', 'Simulated payer');
    } else if (action === 'submit-claim') {
      if (c.discharge.status !== 'approved' || c.claim.status !== 'not-started') throw Error('Final authorization is required, and this claim must not already be submitted.');
      if (payload.confirmed !== true) throw Error('Confirm that you reviewed the sample claim before submitting.');
      c.claim.status = 'submitted'; c.claim.submittedAt = now(); c.claim.reference = 'DEMO-CLM-' + c.id;
      c.claim.amount = c.discharge.approvedAmount;
      log(a, c, 'Sample claim submitted. Acknowledgment ' + c.claim.reference + '.');
    } else if (action === 'settle') {
      if (c.claim.status !== 'submitted') throw Error('Submit a claim before recording a simulated settlement.');
      c.claim.status = 'paid'; c.claim.paidAmount = c.claim.amount; c.claim.paidAt = now(); c.claim.paymentReference = 'DEMO-PAY-' + c.id;
      log(a, c, 'Simulated claim payment of ₹' + c.claim.paidAmount.toLocaleString('en-IN') + ' recorded. This does not change the separate OPD invoice.', 'Demo finance');
    } else throw Error('This demo case action is not supported.');
    if (action !== 'assistant') c.assistantReview = null;
    return c;
  }
  function queueState(a, doctorId) {
    const saved = a.db.queuePauses?.[doctorId];
    return saved?.date === serviceDate() ? saved : { paused: false, reason: '', date: serviceDate() };
  }
  function outOfOrder(a, v) {
    if (!v || v.status !== 'waiting') return false;
    const first = a.db.visits.filter(x => x.doctorId === v.doctorId && x.date === v.date && x.status === 'waiting')
      .sort((x, y) => new Date(x.checkInAt || 0) - new Date(y.checkInAt || 0))[0];
    return !!first && first.id !== v.id;
  }
  function reassignVisitDoctor(a, v, doctorId) {
    if (!v || v.doctorId === doctorId) return;
    if (!a.db.doctors.some(d => d.id === doctorId)) throw Error('Select an available treating doctor.');
    const cases = a.db.insuranceCases.filter(c => c.visitId === v.id && c.preauth.status !== 'declined' && c.claim.status !== 'paid');
    if (cases.some(c => !['draft', 'query'].includes(c.preauth.status) || c.discharge.status !== 'not-started')) {
      throw Error('This visit has a submitted or authorized insurance packet. In this demo, keep its treating doctor fixed and create a new visit for a different doctor.');
    }
    cases.forEach(c => {
      const priorDoctorId = c.doctorId;
      c.doctorId = doctorId;
      c.documents.filter(d => d.owner === 'doctor' && d.phase === 'preauth').forEach(d => {
        if (d.note) {
          d.previousResponses ||= [];
          d.previousResponses.push({ doctorId: priorDoctorId, response: d.note, at: d.updatedAt });
        }
        d.status = 'missing'; d.note = ''; d.revision++; d.updatedAt = now();
        c.tasks.filter(t => t.documentId === d.id).forEach(t => { t.doctorId = doctorId; t.status = 'open'; t.response = ''; t.revision++; delete t.completedAt; });
      });
      c.tasks.forEach(t => { t.doctorId = doctorId; });
      ensureTasks(c); c.assistantReview = null;
      log(a, c, 'Treating doctor reassigned. The new doctor must review clinical evidence before submission. Earlier responses are retained in the record.');
    });
  }
  function allocateToken(a, v) {
    if (v.token) return v.token;
    const d = a.db.doctors.find(x => x.id === v.doctorId);
    if (!d) throw Error('Select a doctor before issuing a token.');
    const prefix = d.tokenPrefix || 'DOC' + d.id.replace(/\D/g, '');
    const issued = a.db.visits.filter(x => x.doctorId === v.doctorId && x.date === v.date && x.token);
    const n = Math.max(0, ...issued.map(x => Number(String(x.token).match(/(\d+)$/)?.[1]) || 0)) + 1;
    v.token = prefix + '-' + String(n).padStart(3, '0');
    return v.token;
  }
  function queueAction(a, action, id, payload = {}) {
    const v = ['pause', 'resume'].includes(action) ? null : a.db.visits.find(x => x.id === id);
    const doctorId = v?.doctorId || id;
    const d = a.db.doctors.find(x => x.id === doctorId);
    if (!d) throw Error('This doctor is no longer available.');
    if (a.workspace === 'provider' && a.ui?.clinician !== doctorId) throw Error('Select the doctor assigned to this queue.');
    if (a.workspace && !['front-office', 'provider'].includes(a.workspace)) throw Error('Use Front Office or the Provider Portal to manage the queue.');
    if (['pause', 'resume'].includes(action)) {
      const reason = clean(payload.reason);
      if (action === 'pause' && reason.length < 3) throw Error('Enter a reason for pausing this queue.');
      a.db.queuePauses[doctorId] = { paused: action === 'pause', reason: action === 'pause' ? reason : '', date: serviceDate(), updatedAt: now() };
      a.log?.(d.name + ' · queue ' + (action === 'pause' ? 'paused: ' + reason : 'resumed') + '.', 'queue');
      return;
    }
    if (!v || v.date !== serviceDate()) throw Error('Queue actions are available for today’s checked-in visits.');
    if (['call', 'recall'].includes(action)) {
      if (queueState(a, doctorId).paused) throw Error('This doctor’s queue is paused. Resume it before calling a patient.');
      if ((action === 'call' && v.status !== 'waiting') || (action === 'recall' && v.status !== 'called')) throw Error('The token has changed. Review its current status.');
      if (a.db.visits.some(x => x.id !== v.id && x.doctorId === doctorId && x.date === v.date && ['called', 'in-consultation'].includes(x.status))) throw Error('This doctor has a patient called or in consultation. Finish or return that visit first.');
      const override = action === 'call' && outOfOrder(a, v);
      if (override && clean(payload.reason).length < 3) throw Error('Record a staff or clinician-directed reason before calling a token ahead of arrival order.');
      v.queueOverrideReason = override ? clean(payload.reason) : '';
      v.status = 'called'; v.calledAt ||= now(); v.lastCalledAt = now();
    } else if (action === 'absent') {
      if (!['waiting', 'called'].includes(v.status)) throw Error('Only waiting or called patients can be marked temporarily absent.');
      if (clean(payload.reason).length < 3) throw Error('Record a short reason for the temporary absence.');
      v.status = 'absent'; v.absentReason = clean(payload.reason); v.absentAt = now();
    } else if (action === 'rejoin') {
      if (v.status !== 'absent') throw Error('This patient is already back in the queue.');
      v.status = 'waiting'; v.returnedAt = now(); v.absentReason = '';
    } else throw Error('This queue action is not supported.');
    v.queueRevision = (v.queueRevision || 0) + 1;
    a.log?.(v.token + ' · ' + ({ call: 'called' + (v.queueOverrideReason ? ' · staff override: ' + v.queueOverrideReason : ''), recall: 'recalled', absent: 'temporarily absent: ' + v.absentReason, rejoin: 'returned to the original arrival order' }[action]) + ' · Room ' + d.room, 'queue');
  }
  function seedCases(a) {
    const samples = [
      { id: 'PR-101', visitId: 'V1006', route: 'private', payerName: 'Sample private insurer / TPA', packageLabel: 'Illustrative planned admission', requestedAmount: 80000, reviewed: ['identity', 'clinical'] },
      { id: 'AP-104', visitId: 'V1005', route: 'government', payerName: 'Dr NTR Vaidya Seva / AB PM-JAY — AP', packageLabel: 'Illustrative AP package — DEMO-GM-01', requestedAmount: 60000, reviewed: ['identity', 'estimate'] },
      { id: 'PR-102', visitId: 'V1008', route: 'private', payerName: 'Sample private insurer / TPA', packageLabel: 'Illustrative orthopedics episode', requestedAmount: 120000, reviewed: ['identity', 'clinical', 'estimate'], submitted: true },
      { id: 'AP-105', visitId: 'V1004', route: 'government', payerName: 'Dr NTR Vaidya Seva / AB PM-JAY — AP', packageLabel: 'Illustrative AP package — DEMO-ORTHO-01', requestedAmount: 90000, reviewed: ['identity', 'clinical', 'estimate', 'final-bill'], approved: true }
    ];
    return samples.filter(s => a.db.visits.some(v => v.id === s.visitId)).map(s => {
      const c = makeCase(a, s, s.id);
      c.eligibility = { status: 'verified', reference: 'DEMO-ELIG-' + c.id, verifiedAt: now(), source: 'Fictional seed record' };
      c.documents.forEach(d => { if (s.reviewed.includes(d.id)) { d.status = 'reviewed'; d.note = 'Reviewed fictional sample evidence. This is not a real patient document.'; d.revision = 1; d.updatedAt = now(); } });
      if (s.submitted || s.approved) {
        c.preauth.status = s.approved ? 'approved' : 'submitted'; c.preauth.reference = 'DEMO-PRE-' + c.id; c.preauth.submittedAt = now();
      }
      if (s.approved) {
        c.preauth.approvedAmount = 85000; c.preauth.decisionAt = now(); c.preauth.decisionReference = 'DEMO-AUTH-' + c.id;
        c.preauth.conditions = 'Fictional preauthorization. Discharge authorization and payment are tracked separately.';
        c.discharge.status = 'draft';
      }
      ensureTasks(c);
      c.timeline.unshift({ at: now(), actor: 'Demo setup', message: s.approved ? 'Simulated preauthorization received; discharge documentation is open.' : s.submitted ? 'Sample preauthorization submitted; awaiting a simulated payer response.' : 'Sample case awaits the remaining documentation.' });
      return c;
    });
  }
  function normalize(a) {
    const db = a.db;
    if (!db.settings || typeof db.settings !== 'object' || Array.isArray(db.settings)) db.settings = {};
    const defaults = { hospitalName: 'Meadow Hospital', region: 'Andhra Pradesh', hospitalTimezone: 'Asia/Kolkata', tokenLanguage: 'bilingual', recallPolicy: 'Return to original arrival order', coordinatorName: 'Insurance coordinator' };
    Object.entries(defaults).forEach(([key, value]) => { if (db.settings[key] === undefined) db.settings[key] = value; });
    if (!['bilingual', 'en', 'te'].includes(db.settings.tokenLanguage)) db.settings.tokenLanguage = 'bilingual';
    db.queuePauses ||= {};
    const prefixes = { D1: 'GM', D2: 'CARD', D3: 'PED', D4: 'ORTHO' };
    db.doctors.forEach(d => { d.tokenPrefix ||= prefixes[d.id] || 'DOC' + d.id.replace(/\D/g, ''); });
    if (!Array.isArray(db.payerProfiles)) db.payerProfiles = [
      { id: 'private-demo', route: 'private', label: 'Private insurance / TPA', version: 'DEMO-2026.12', effectiveDate: '2026-12-07', coordinator: 'Insurance coordinator', requirementsNote: 'Illustrative requirements only. Confirm the actual policy, payer checklist and applicable timelines before any live use.', sourceUrl: 'https://www.hdfcergo.com/claim/register-health-insurance-claim/cashless-claims' },
      { id: 'ap-demo', route: 'government', label: 'Dr NTR Vaidya Seva / AB PM-JAY — AP', version: 'DEMO-2026.12', effectiveDate: '2026-12-07', coordinator: 'Scheme help desk / MEDCO', requirementsNote: 'Illustrative workflow only. Verify current beneficiary, hospital and package requirements in the authorized scheme channel. No coverage limit or turnaround promise is implied.', sourceUrl: 'https://www.aiimsmangalagiri.edu.in/wp-content/uploads/2025/01/Tender-Document-3.pdf' }
    ];
    if (!Array.isArray(db.insuranceCases)) db.insuranceCases = seedCases(a);
    db.operationsVersion = 1;
  }
  window.CareDeskOps = { serviceDate, shiftDate, normalize, createCase, getCase, required, review, summary, act, queueState, allocateToken, queueAction, outOfOrder, reassignVisitDoctor, roleName };
})();
