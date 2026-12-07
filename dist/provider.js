/* CareDesk physician preview. This module uses the shared demonstration records. */
(() => {
  'use strict';

  const routes = ['my-day', 'my-patients', 'consultations', 'documentation'];
  const operations = a => a.ops || window.CareDeskOps;
  const clinicalFields = ['reason', 'assessment', 'plan', 'orders', 'followUpDate'];
  const visitOrder = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
  const recentFirst = (a, b) => visitOrder(b, a);
  const enteredNote = v => clinicalFields.some(key => String(v.clinical?.[key] || '').trim());
  const noteLabel = v => v.status === 'completed' ? (enteredNote(v) ? 'Completed note' : 'No note recorded') : enteredNote(v) ? 'Draft saved' : 'Not started';
  const ownVisit = (id, a) => {
    const v = a.visit(id);
    return v && v.doctorId === a.ui.clinician ? v : null;
  };
  const selectedDoctor = a => a.doctor(a.ui.clinician);
  const selectedDate = a => a.ui.date || a.today();

  function normalize(a) {
    if (!a.db.doctors.some(d => d.id === a.ui.clinician)) {
      a.ui.clinician = (a.db.doctors.find(d => d.active !== false) || a.db.doctors[0])?.id || '';
    }
    if (!['all', 'drafts', 'completed'].includes(a.ui.clinicalTab)) a.ui.clinicalTab = 'all';
    if (!['open', 'completed', 'all'].includes(a.ui.documentationTab)) a.ui.documentationTab = 'open';
    if (a.ui.documentationCase === undefined) a.ui.documentationCase = new URLSearchParams(window.location?.search || '').get('case') || 'all';
    a.db.visits.forEach(v => {
      if (v.clinical && (typeof v.clinical !== 'object' || Array.isArray(v.clinical))) v.clinical = {};
    });
  }

  function matchesPatient(p, a) {
    if (!p) return false;
    const q = String(a.ui.search || '').trim().toLowerCase();
    if (!q) return true;
    const digits = q.replace(/\D/g, '');
    return [p.name, p.id, p.phone, p.city].join(' ').toLowerCase().includes(q) ||
      (digits.length >= 3 && String(p.phone || '').replace(/\D/g, '').includes(digits));
  }

  function assignedVisits(a, date) {
    return a.db.visits.filter(v => v.doctorId === a.ui.clinician && (!date || v.date === date));
  }

  function doctorTasks(a) {
    return (a.db.insuranceCases || []).filter(c => c.doctorId === a.ui.clinician).flatMap(c =>
      (c.tasks || []).filter(task => task.owner === 'doctor' && (!task.doctorId || task.doctorId === a.ui.clinician)).map(task => ({
        case: c, task, document: (c.documents || []).find(doc => doc.id === task.documentId)
      }))).filter(item => item.document);
  }

  function documentationBanner(a, visitId = '') {
    const tasks = doctorTasks(a).filter(item => item.task.status === 'open' && (!visitId || item.case.visitId === visitId));
    if (!tasks.length) return '';
    const caseId = visitId ? tasks[0].case.id : '';
    return '<div class="clinical-documentation-banner">' + a.icon('receipt') + '<div><strong>' + tasks.length + ' insurance documentation ' + (tasks.length === 1 ? 'task' : 'tasks') + '</strong><p>Provide a separate response for the coordinator. Completed clinical notes stay unchanged.</p></div>' +
      a.btn('Review tasks', 'clinical-documentation', caseId, 'secondary small') + '</div>';
  }

  function queueControls(a) {
    const ops = operations(a), d = selectedDoctor(a);
    if (!ops?.queueState || !d || selectedDate(a) !== a.today()) return '';
    const queue = ops.queueState(a, d.id);
    return '<div class="clinical-queue-controls ' + (queue.paused ? 'paused' : '') + '"><div><strong>' + (queue.paused ? 'Queue paused' : 'Queue running') + '</strong><span>' +
      a.esc(queue.paused ? queue.reason || 'New callouts are paused.' : 'Tokens retain their arrival order. Callouts are simulated.') + '</span></div>' +
      a.btn(queue.paused ? 'Resume queue' : 'Pause queue', queue.paused ? 'clinical-queue-resume' : 'clinical-queue-pause', d.id, 'secondary small') + '</div>';
  }

  function noteTag(v, a) {
    const cls = v.status === 'completed' && enteredNote(v) ? 'final' : enteredNote(v) ? 'draft' : 'missing';
    return '<span class="clinical-note-tag ' + cls + '">' + a.esc(noteLabel(v)) + '</span>';
  }

  function clinicianPicker(a) {
    return '<div class="clinical-preview"><label for="clinical-clinician">Preview as</label><select class="select" id="clinical-clinician">' +
      a.db.doctors.map(d => '<option value="' + a.esc(d.id) + '"' + (d.id === a.ui.clinician ? ' selected' : '') + '>' + a.esc(d.name) + (d.active === false ? ' · inactive' : '') + '</option>').join('') + '</select></div>';
  }

  function heading(title, subtitle, a) {
    return '<section class="page-heading clinical-heading"><div class="clinical-heading-copy"><div class="eyebrow">PHYSICIAN WORKSPACE</div><h1 class="page-title">' + a.esc(title) + '</h1><p class="subtitle">' + a.esc(subtitle) + '</p></div>' + clinicianPicker(a) + '</section>';
  }

  function dateToolbar(a) {
    const d = selectedDoctor(a), day = selectedDate(a);
    return '<div class="clinical-toolbar"><div class="clinical-date-controls"><button class="icon-button" data-action="clinical-prev-date" aria-label="Previous day">' + a.icon('left') + '</button><label class="clinical-date-label" for="clinical-date">Schedule date</label><input class="date-input" id="clinical-date" type="date" value="' + a.esc(day) + '"><button class="icon-button" data-action="clinical-next-date" aria-label="Next day">' + a.icon('chevron') + '</button>' + a.btn('Today', 'clinical-today', '', 'ghost small') + '</div><div class="clinical-identity">' + a.avatar(d, d.color) + '<span><strong>' + a.esc(d.specialty) + '</strong><span class="secondary-text">Room ' + a.esc(d.room) + '</span></span>' + (day === a.today() ? a.status(a.providerState(d)) : '') + '</div></div>';
  }

  function personButton(p, a, sub = '') {
    return '<button class="clinical-person-button" data-action="clinical-patient" data-id="' + a.esc(p.id) + '">' + a.avatar(p, 'teal') + '<span><strong>' + a.esc(p.name) + '</strong><span class="secondary-text">' + a.esc(sub || p.id + ' · ' + p.age + ' years · ' + p.gender) + '</span></span></button>';
  }

  function nextAction(v, a) {
    if (v.date === a.today() && v.status === 'waiting') return a.btn('Call patient', 'clinical-call', v.id, 'secondary small');
    if (v.date === a.today() && v.status === 'called') return a.btn('Start consultation', 'clinical-start', v.id, 'primary small') + '<span class="clinical-token-actions">' + a.btn('Recall', 'clinical-queue-recall', v.id, 'ghost small') + a.btn('Absent', 'clinical-queue-absent', v.id, 'ghost small') + '</span>';
    if (v.date === a.today() && v.status === 'absent') return a.btn('Rejoin queue', 'clinical-queue-rejoin', v.id, 'secondary small');
    if (v.date === a.today() && v.status === 'in-consultation') return a.btn('Open consultation', 'clinical-open', v.id, 'primary small', 'edit');
    return a.btn(v.status === 'completed' ? 'View note' : 'View visit', 'clinical-open', v.id, 'ghost small');
  }

  function visitRow(v, a, compact = false) {
    const p = a.patient(v.patientId);
    if (!p) return '';
    return '<div class="clinical-visit-row' + (compact ? ' compact' : '') + '"><div class="clinical-visit-time"><strong>' + a.timeLabel(v.time) + '</strong><span>' + a.esc(v.token || v.type) + '</span></div><div class="clinical-visit-person">' + personButton(p, a, compact ? p.id : '') + '</div><div class="clinical-visit-actions">' + a.status(v.status) + nextAction(v, a) + '</div></div>';
  }

  function focusPanel(visits, a) {
    const current = visits.find(v => v.status === 'in-consultation');
    const next = visits.filter(v => ['waiting', 'called'].includes(v.status)).sort((x, y) => new Date(x.checkInAt) - new Date(y.checkInAt))[0];
    const v = current || next;
    if (!v) return '<section class="panel clinical-focus"><div class="clinical-focus-top"><span class="stat-icon teal">' + a.icon('checkCircle') + '</span><span class="eyebrow">' + (a.ui.search ? 'PATIENT SEARCH' : 'A LITTLE ROOM TO BREATHE') + '</span></div><h2>' + (a.ui.search ? 'No queued patients match this search' : 'No patients in your queue') + '</h2><p class="subtitle">' + (a.ui.search ? 'Try another patient name, ID or phone number.' : 'Checked-in patients assigned to you will appear here. Reception manages registration and arrivals.') + '</p></section>';
    const p = a.patient(v.patientId), isToday = v.date === a.today();
    return '<section class="panel clinical-focus"><div class="clinical-focus-top"><span class="eyebrow">' + (current ? 'IN YOUR CONSULTATION ROOM' : 'NEXT IN YOUR QUEUE') + '</span>' + a.status(v.status) + '</div><div class="clinical-focus-patient">' + a.avatar(p, 'teal', 'large') + '<div><h2>' + a.esc(p.name) + '</h2><p>' + a.esc(p.id + ' · ' + p.age + ' years · ' + p.gender) + '</p></div></div><div class="clinical-focus-meta"><span>' + a.icon('clock') + a.timeLabel(v.time) + '</span><span>' + a.icon('queue') + 'Token ' + a.esc(v.token || '—') + '</span>' + noteTag(v, a) + '</div>' + (v.notes ? '<p class="clinical-note-snippet"><strong>Reception note:</strong> ' + a.esc(v.notes) + '</p>' : '') + '<div class="clinical-focus-actions">' + nextAction(v, a) + a.btn('Patient history', 'clinical-patient', p.id, 'ghost small') + '</div>' + (!isToday ? '<p class="clinical-privacy">Historical visits are shown for review. Queue actions are available for today.</p>' : '') + '</section>';
  }

  function myDay(a) {
    const d = selectedDoctor(a), date = selectedDate(a), all = assignedVisits(a, date), filtered = all.filter(v => matchesPatient(a.patient(v.patientId), a));
    const queued = filtered.filter(v => ['waiting', 'called'].includes(v.status)).sort((x, y) => new Date(x.checkInAt) - new Date(y.checkInAt));
    const scheduled = filtered.filter(v => v.status === 'scheduled').sort(visitOrder);
    const absent = filtered.filter(v => v.status === 'absent').sort((x, y) => new Date(x.checkInAt) - new Date(y.checkInAt));
    const finished = filtered.filter(v => v.status === 'completed').sort((x, y) => new Date(y.completedAt || 0) - new Date(x.completedAt || 0));
    return heading('Your day, with a little more focus.', d.name + ' · ' + a.dateLabel(date, { weekday: 'long', day: 'numeric', month: 'long' }), a) + dateToolbar(a) + queueControls(a) + documentationBanner(a) +
      '<div class="stats-grid clinical-stats">' +
      a.statCard('Assigned visits', all.filter(a.active).length, 'On the selected schedule date', 'calendar', 'blue') +
      a.statCard('Waiting for you', all.filter(v => ['waiting', 'called'].includes(v.status)).length, 'Checked in by reception', 'clock', 'amber') +
      a.statCard('In consultation', all.filter(v => v.status === 'in-consultation').length, 'Ready for visit documentation', 'stethoscope', 'teal') +
      a.statCard('Completed', all.filter(v => v.status === 'completed').length, 'Handed back to the front office', 'checkCircle', 'purple') + '</div>' +
      '<div class="clinical-layout"><div class="clinical-main">' + focusPanel(filtered.filter(a.active), a) +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Your waiting list <span class="badge">' + queued.length + '</span></h2><p class="panel-subtitle">Ordered by check-in time</p></div></div><div class="clinical-visit-list">' + (queued.length ? queued.map(v => visitRow(v, a)).join('') : a.empty(a.ui.search ? 'No matching patients' : 'The waiting list is clear', a.ui.search ? 'Try a different patient name, ID or phone.' : 'Patients appear after reception checks them in.')) + '</div></section></div><aside class="clinical-side">' +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Still to arrive <span class="badge">' + scheduled.length + '</span></h2><p class="panel-subtitle">Scheduled appointments</p></div></div><div class="clinical-visit-list">' + (scheduled.length ? scheduled.map(v => visitRow(v, a, true)).join('') : a.empty('No upcoming arrivals', 'No scheduled visits match this view.')) + '</div></section>' +
      (absent.length ? '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Temporarily absent <span class="badge">' + absent.length + '</span></h2><p class="panel-subtitle">Rejoin retains the original arrival order.</p></div></div><div class="clinical-visit-list">' + absent.map(v => visitRow(v, a, true)).join('') + '</div></section>' : '') +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Recently completed</h2><p class="panel-subtitle">Notes and reception handoff</p></div></div><div class="clinical-visit-list">' + (finished.length ? finished.slice(0, 3).map(v => visitRow(v, a, true)).join('') : a.empty('No completed visits yet', 'Completed consultations appear here.')) + '</div></section></aside></div>';
  }

  function myPatients(a) {
    const assigned = assignedVisits(a), ids = new Set(assigned.map(v => v.patientId));
    const patients = a.db.patients.filter(p => ids.has(p.id) && matchesPatient(p, a)).sort((x, y) => x.name.localeCompare(y.name));
    return heading('Your patients, one clear history.', 'Patients with visits assigned to ' + selectedDoctor(a).name + '.', a) +
      '<div class="clinical-toolbar"><span class="secondary-text">' + patients.length + ' matching patients · search by name, ID or phone above</span><span class="demo-pill">Assigned patient records</span></div>' +
      (patients.length ? '<div class="clinical-patient-grid">' + patients.map(p => {
        const list = assigned.filter(v => v.patientId === p.id).sort(recentFirst), last = list.find(v => v.status === 'completed'), current = list.find(v => v.date === a.today() && v.status === 'in-consultation');
        const next = list.filter(v => v.status === 'scheduled' && v.date >= a.today()).sort(visitOrder)[0];
        return '<article class="panel clinical-patient-card"><div class="clinical-patient-header">' + personButton(p, a) + '</div><div class="clinical-patient-facts"><div><span>Assigned visits</span><strong>' + list.filter(a.active).length + '</strong></div><div><span>Last completed</span><strong>' + (last ? a.dateLabel(last.date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No completed visit') + '</strong></div><div><span>Next appointment</span><strong>' + (next ? a.dateLabel(next.date) + ' · ' + a.timeLabel(next.time) : 'Not scheduled') + '</strong></div></div><div class="clinical-patient-footer">' + a.btn('View history', 'clinical-patient', p.id, 'secondary small') + (current ? a.btn('Open consultation', 'clinical-open', current.id, 'primary small') : '') + '</div></article>';
      }).join('') + '</div>' : a.empty('No assigned patients match', 'Patients appear when reception books a visit with this physician.'));
  }

  function consultations(a) {
    const day = selectedDate(a), all = assignedVisits(a, day).filter(v => ['in-consultation', 'completed'].includes(v.status) || enteredNote(v));
    const list = all.filter(v => matchesPatient(a.patient(v.patientId), a) && (a.ui.clinicalTab === 'all' || (a.ui.clinicalTab === 'drafts' ? v.status !== 'completed' : v.status === 'completed'))).sort(recentFirst);
    return heading('Consultations, thoughtfully documented.', 'Save a draft during the visit, then complete the consultation for front office handoff.', a) + dateToolbar(a) +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Visit documentation <span class="badge">' + list.length + '</span></h2><p class="panel-subtitle">' + a.dateLabel(day, { day: 'numeric', month: 'long', year: 'numeric' }) + '</p></div><div class="filter-chips clinical-tabs">' + [['all', 'All'], ['drafts', 'In progress'], ['completed', 'Completed']].map(([value, label]) => '<button class="chip ' + (a.ui.clinicalTab === value ? 'active' : '') + '" data-action="clinical-tab" data-id="' + value + '">' + label + '</button>').join('') + '</div></div>' +
      (list.length ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Patient</th><th>Visit</th><th>Documentation</th><th>Visit status</th><th></th></tr></thead><tbody>' + list.map(v => '<tr><td>' + personButton(a.patient(v.patientId), a) + '</td><td><span class="primary-text">' + a.timeLabel(v.time) + '</span><span class="secondary-text">' + a.esc(v.type) + '</span></td><td>' + noteTag(v, a) + (v.clinical?.savedAt ? '<span class="secondary-text">Saved ' + a.ago(v.clinical.savedAt) + '</span>' : '') + '</td><td>' + a.status(v.status) + '</td><td class="text-right">' + nextAction(v, a) + '</td></tr>').join('') + '</tbody></table></div>' : a.empty('No consultations in this view', 'Choose another date or filter. Start a checked-in visit from My day.')) + '</section>';
  }

  function render(route, a) {
    if (!routes.includes(route)) return '';
    normalize(a);
    if (!selectedDoctor(a)) return '<div class="clinical-workspace">' + a.empty('No physicians available', 'Add a provider in Administration to begin this preview.') + '</div>';
    const content = route === 'my-day' ? myDay(a) : route === 'my-patients' ? myPatients(a) : route === 'documentation' ? documentation(a) : consultations(a);
    return '<div class="clinical-workspace">' + content + '</div>';
  }

  function context(v, a) {
    const p = a.patient(v.patientId), d = a.doctor(v.doctorId);
    return '<div class="clinical-context">' + a.avatar(p, d.color, 'large') + '<div><strong>' + a.esc(p.name) + '</strong><span>' + a.esc(p.id + ' · ' + p.age + ' years · ' + p.gender) + '</span><span>' + a.dateLabel(v.date, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + a.timeLabel(v.time) + ' · Room ' + a.esc(d.room) + '</span></div>' + a.status(v.status) + '</div>';
  }

  function textField(label, name, value, hint, rows = 3, max = 4000) {
    return '<div class="field full clinical-note-field"><label for="clinical-' + name + '">' + label + '</label><textarea id="clinical-' + name + '" name="' + name + '" rows="' + rows + '" maxlength="' + max + '">' + value + '</textarea>' + (hint ? '<span class="field-hint">' + hint + '</span>' : '') + '</div>';
  }

  function noteRead(v, a) {
    const c = v.clinical || {};
    if (!enteredNote(v)) return '<div class="form-message"><strong>No consultation note recorded</strong><p>This sample visit has no clinical documentation.</p></div>';
    return '<div class="clinical-note-read">' + [['Reason for visit', 'reason'], ['Findings & assessment', 'assessment'], ['Plan', 'plan'], ['Orders / requests', 'orders']].map(([label, key]) => c[key] ? '<section><h3>' + label + '</h3><p>' + a.esc(c[key]) + '</p></section>' : '').join('') + (c.followUpDate ? '<section><h3>Follow-up date</h3><p>' + a.dateLabel(c.followUpDate, { day: 'numeric', month: 'long', year: 'numeric' }) + '</p></section>' : '') + '</div>' +
      (c.savedAt ? '<p class="clinical-privacy">Saved ' + a.esc(new Date(c.savedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })) + ' IST · ' + a.esc(a.doctor(c.authorId)?.name || a.doctor(v.doctorId).name) + '</p>' : '');
  }

  function billingHandoff(v, a) {
    const bill = a.db.invoices.find(i => i.visitId === v.id);
    return '<div class="clinical-handoff"><span class="stat-icon teal">' + a.icon('checkCircle') + '</span><div><strong>Ready for the front office</strong><p>' + (bill ? a.esc(bill.id) + ' · ' + a.money(a.invBalance(bill)) + ' balance due. Reception can collect payment and print the receipt.' : 'Reception can review the completed visit and create its invoice.') + '</p></div></div>';
  }

  function openEncounter(id, a) {
    const v = ownVisit(id, a);
    if (!v) { a.toast('Choose a visit assigned to the selected physician.', true); return; }
    const p = a.patient(v.patientId), c = v.clinical || {}, editable = v.status === 'in-consultation' && v.date === a.today();
    let body = context(v, a);
    if (v.notes) body += '<p class="clinical-note-snippet"><strong>Reception note:</strong> ' + a.esc(v.notes) + '</p>';
    body += documentationBanner(a, v.id);
    if (editable) {
      body += '<form id="clinical-note-form" data-visit="' + a.esc(id) + '" data-intent="draft" data-revision="' + (Number(c.revision) || 0) + '">' + a.errorBox + '<div class="clinical-form-header"><h3 class="section-heading">Consultation note</h3><span id="clinical-save-state" class="clinical-save-state">' + (c.savedAt ? 'Draft saved ' + a.ago(c.savedAt) : 'Not yet saved') + '</span></div><div class="form-grid">' +
        textField('Reason for visit', 'reason', a.esc(c.reason || ''), 'Required to complete the visit.', 2, 1500) +
        textField('Findings & assessment', 'assessment', a.esc(c.assessment || ''), 'Record your observations and assessment. Required to complete.', 4) +
        textField('Plan', 'plan', a.esc(c.plan || ''), 'Record the agreed next steps. Required to complete.', 3) +
        textField('Orders / requests', 'orders', a.esc(c.orders || ''), 'Optional text only. This prototype does not send orders or prescriptions.', 2) +
        '<div class="field"><label for="clinical-followUpDate">Follow-up date</label><input type="date" id="clinical-followUpDate" name="followUpDate" min="' + a.today() + '" value="' + a.esc(c.followUpDate || '') + '"><span class="field-hint">Optional. Reception still needs to book the follow-up appointment.</span></div></div><p class="clinical-privacy">Use fictional information. Drafts remain editable until the visit is completed.</p></form>';
      const footer = a.btn('Close', 'close-modal', '', 'secondary') + a.btn('Save draft', 'clinical-save-draft', id, 'secondary', 'edit') + a.btn('Complete consultation', 'clinical-finish', id, 'primary', 'checkCircle');
      a.openModal('Consultation · ' + p.name, a.doctor(v.doctorId).name + ' · ' + v.id, body, footer, true);
      return;
    }
    if (v.status === 'scheduled') body += '<div class="form-message"><strong>Reception check-in pending</strong><p>This patient must check in at the front office before the consultation can start.</p></div>';
    else if (['waiting', 'called'].includes(v.status)) body += '<div class="form-message"><strong>' + (v.status === 'waiting' ? 'Patient is waiting' : 'Patient has been called') + '</strong><p>Start the consultation to open the visit documentation.</p></div>';
    if (v.date !== a.today() && v.status !== 'completed') body += '<div class="form-message"><strong>Historical or future visit</strong><p>This visit is available for review. Queue progression and documentation are available on the scheduled day.</p></div>';
    body += noteRead(v, a);
    if (v.status === 'completed') body += billingHandoff(v, a) + '<p class="clinical-privacy">Completed consultation notes are read-only in this prototype.</p>';
    const action = v.date === a.today() && ['waiting', 'called'].includes(v.status) ? nextAction(v, a) : '';
    a.openModal(v.status === 'completed' ? 'Completed consultation' : 'Visit overview', p.name + ' · ' + v.id, body, a.btn('Close', 'close-modal') + a.btn('Patient history', 'clinical-patient', p.id, 'secondary') + action, true);
  }

  function patientHistory(id, a) {
    const p = a.patient(id), visits = assignedVisits(a).filter(v => v.patientId === id).sort(recentFirst);
    if (!p || !visits.length) { a.toast('This patient has no visits assigned to the selected physician.', true); return; }
    const body = '<div class="clinical-context">' + a.avatar(p, 'teal', 'large') + '<div><strong>' + a.esc(p.name) + '</strong><span>' + a.esc(p.id + ' · ' + p.age + ' years · ' + p.gender) + '</span><span>' + a.esc(p.phone || 'Phone not provided') + '</span></div></div><div class="detail-grid"><div class="detail-item"><span>Town / city</span><strong>' + a.esc(p.city || 'Not provided') + '</strong></div><div class="detail-item"><span>Blood group</span><strong>' + a.esc(p.bloodGroup || 'Not provided') + '</strong></div><div class="detail-item"><span>Assigned visits</span><strong>' + visits.filter(a.active).length + '</strong></div></div><h3 class="section-heading">History with ' + a.esc(selectedDoctor(a).name) + '</h3><div class="clinical-history-list">' + visits.map(v => '<article class="clinical-history-item"><div class="clinical-history-top"><div><strong>' + a.dateLabel(v.date, { day: 'numeric', month: 'long', year: 'numeric' }) + '</strong><span class="secondary-text">' + a.timeLabel(v.time) + ' · ' + a.esc(v.type) + ' · ' + a.esc(v.id) + '</span></div>' + a.status(v.status) + '</div>' + (v.clinical?.reason ? '<p class="clinical-note-snippet">' + a.esc(String(v.clinical.reason).slice(0, 200)) + (String(v.clinical.reason).length > 200 ? '…' : '') + '</p>' : '') + '<div class="clinical-patient-footer">' + noteTag(v, a) + a.btn(v.status === 'completed' ? 'View completed note' : v.status === 'in-consultation' ? 'Open consultation' : 'View visit', 'clinical-open', v.id, 'secondary small') + '</div></article>').join('') + '</div>';
    a.openModal('Patient history', 'Visits assigned to the selected physician', body, a.btn('Close', 'close-modal'), true);
  }

  function documentation(a) {
    const tasks = doctorTasks(a), open = tasks.filter(item => item.task.status === 'open');
    const q = String(a.ui.search || '').trim().toLowerCase();
    const cases = [...new Map(tasks.map(item => [item.case.id, item.case])).values()];
    const filtered = tasks.filter(item => (a.ui.documentationTab === 'all' || item.task.status === a.ui.documentationTab) &&
      (a.ui.documentationCase === 'all' || item.case.id === a.ui.documentationCase) &&
      (!q || [item.case.id, a.patient(item.case.patientId)?.name, item.case.programme, item.case.payerName, item.document.label, item.task.label, item.task.response].join(' ').toLowerCase().includes(q)));
    const visibleCases = [...new Map(filtered.map(item => [item.case.id, item.case])).values()];
    return heading('Insurance documentation', 'Respond to coordinator requests for your assigned cases. Each response is recorded separately from the consultation note.', a) +
      '<div class="clinical-simulation-note">' + a.icon('info') + '<p><strong>Fictional documentation workflow.</strong> Responses mark demo tasks as reviewed. They do not authorize treatment, approve benefits or submit documents to a payer.</p></div>' +
      '<div class="stats-grid clinical-stats">' +
      a.statCard('Open tasks', open.length, 'Assigned to this provider', 'receipt', 'amber') +
      a.statCard('Preauthorization', open.filter(item => item.document.phase === 'preauth').length, 'Open supporting-document tasks', 'calendar', 'blue') +
      a.statCard('Discharge', open.filter(item => item.document.phase === 'discharge').length, 'Open discharge-document tasks', 'checkCircle', 'purple') +
      a.statCard('Responded', tasks.filter(item => item.task.status === 'completed').length, 'Responses saved for the coordinator', 'stethoscope', 'teal') + '</div>' +
      '<div class="clinical-documentation-toolbar"><div class="filter-chips">' + [['open', 'Open tasks'], ['completed', 'Responded'], ['all', 'All tasks']].map(([value, label]) => '<button class="chip ' + (a.ui.documentationTab === value ? 'active' : '') + '" data-action="clinical-doc-tab" data-id="' + value + '">' + label + '</button>').join('') +
      '</div><label class="sr-only" for="clinical-doc-case-filter">Insurance case</label><select class="select" id="clinical-doc-case-filter"><option value="all">All assigned cases</option>' +
      cases.map(c => '<option value="' + a.esc(c.id) + '"' + (a.ui.documentationCase === c.id ? ' selected' : '') + '>' + a.esc(c.id + ' · ' + (a.patient(c.patientId)?.name || 'Sample patient')) + '</option>').join('') + '</select></div>' +
      (visibleCases.length ? '<div class="clinical-documentation-cases">' + visibleCases.map(c => {
        const patient = a.patient(c.patientId), summary = operations(a)?.summary?.(c, a);
        return '<section class="panel clinical-documentation-case"><div class="panel-header"><div><h2 class="panel-title">' + a.esc(patient?.name || 'Sample patient') + ' <span class="badge">' + a.esc(c.id) + '</span></h2><p class="panel-subtitle">' + a.esc(c.programme || c.payerName || 'Insurance simulation') + ' · ' + a.esc(c.packageLabel || 'Supporting documentation') + '</p></div>' + (summary ? '<span class="clinical-case-phase">' + a.esc(summary.label) + '</span>' : '') + '</div><div class="clinical-document-task-list">' +
          filtered.filter(item => item.case.id === c.id).map(item => '<article class="clinical-document-task"><span class="clinical-document-icon">' + a.icon(item.document.phase === 'discharge' ? 'checkCircle' : 'receipt') + '</span><div><h3>' + a.esc(item.task.label || item.document.label) + '</h3><p>' + a.esc(item.document.request || item.document.note || 'Add a supporting response for the insurance coordinator.') + '</p><span class="secondary-text">' + (item.document.phase === 'discharge' ? 'Discharge' : 'Preauthorization') + ' · Rule ' + a.esc(c.ruleVersion || 'Demo') + '</span></div><div class="clinical-document-task-actions"><span class="status ' + (item.task.status === 'completed' ? 'completed' : 'waiting') + '">' + (item.task.status === 'completed' ? 'Responded' : 'Response needed') + '</span><button class="button ' + (item.task.status === 'completed' ? 'secondary' : 'primary') + ' small" data-action="clinical-doc-open" data-id="' + a.esc(item.document.id) + '" data-case="' + a.esc(c.id) + '">' + (item.task.status === 'completed' ? 'View response' : 'Respond') + '</button></div></article>').join('') + '</div></section>';
      }).join('') + '</div>' : a.empty('No documentation tasks match', open.length ? 'Try another case, task status or search.' : 'New requests appear when the coordinator assigns a documentation task.', a.btn('Clear filters', 'clinical-doc-clear', '', 'secondary')));
  }

  function documentTaskModal(caseId, documentId, a) {
    const ops = operations(a), c = ops?.getCase?.(a, caseId);
    const item = doctorTasks(a).find(row => row.case.id === caseId && row.document.id === documentId && row.task.status === 'open') ||
      doctorTasks(a).find(row => row.case.id === caseId && row.document.id === documentId);
    if (!c || c.doctorId !== a.ui.clinician || !item) { a.toast('Choose a documentation task assigned to this provider.', true); return; }
    const complete = item.task.status === 'completed';
    const intro = '<div class="clinical-document-context"><strong>' + a.esc(a.patient(c.patientId)?.name || 'Sample patient') + '</strong><span>' + a.esc(c.id + ' · ' + (c.programme || c.payerName || 'Insurance simulation')) + '</span><span>' + a.esc(item.document.phase === 'discharge' ? 'Discharge supporting document' : 'Preauthorization supporting document') + '</span></div>';
    const request = '<div class="clinical-document-request"><h3>Coordinator request</h3><p>' + a.esc(item.document.request || item.task.label || item.document.label) + '</p></div>';
    const body = complete ? intro + request + '<div class="clinical-note-read"><section><h3>Recorded response</h3><p>' + a.esc(item.task.response || item.document.response || 'Documentation reviewed in the demo.') + '</p></section></div><p class="clinical-privacy">This response is a separate record. The final clinical note has not changed.</p>' :
      intro + request + '<form id="clinical-document-response-form" data-case="' + a.esc(c.id) + '" data-document="' + a.esc(documentId) + '" data-revision="' + (Number(item.document.revision) || 0) + '">' + a.errorBox +
      textField('Documentation response', 'response', a.esc(item.task.response || ''), 'Use 10–4,000 characters of fictional details. Saving marks this supporting document reviewed for the coordinator; no payer transmission occurs.', 6, 4000) + '</form>';
    a.openModal(complete ? 'Documentation response' : 'Respond to documentation task', item.document.label, body,
      a.btn('Close', 'close-modal') + (!complete ? '<button type="submit" class="button primary" form="clinical-document-response-form">Save response</button>' : ''));
  }

  function queueReasonModal(kind, id, a) {
    const isPause = kind === 'pause', isPriorityCall = kind === 'call', v = isPause ? null : ownVisit(id, a);
    if ((!isPause && !v) || (isPause && id !== a.ui.clinician)) { a.toast('Choose a queue action for the selected provider.', true); return; }
    a.openModal(isPause ? 'Pause the queue' : isPriorityCall ? 'Call token out of arrival order' : 'Mark patient temporarily absent', isPause ? selectedDoctor(a).name : (a.patient(v.patientId)?.name || '') + ' · Token ' + (v.token || '—'),
      '<form id="clinical-queue-reason-form" data-kind="' + kind + '" data-record="' + a.esc(id) + '">' + a.errorBox +
      textField(isPriorityCall ? 'Staff override reason' : 'Reason', 'reason', '', isPause ? 'A reason is required. Pausing stops new callouts; it does not cancel visits.' : isPriorityCall ? 'Another token arrived first. Record why staff are calling this token ahead of the waiting order. This is a staff decision; no automated triage is performed.' : 'A reason is required. The patient can rejoin at the original arrival order.', 3, 300) + '</form>',
      a.btn('Cancel', 'close-modal') + '<button type="submit" class="button primary" form="clinical-queue-reason-form">' + (isPause ? 'Pause queue' : isPriorityCall ? 'Record reason & call token' : 'Mark absent') + '</button>');
  }

  function performQueueAction(kind, id, payload, a, form = false) {
    const ops = operations(a);
    if (!ops?.queueAction) { a.toast('Queue controls are unavailable. Reload this demo.', true); return false; }
    const isProviderAction = ['pause', 'resume'].includes(kind);
    if (isProviderAction ? id !== a.ui.clinician : !ownVisit(id, a)) { a.toast('Choose a queue action for the selected provider.', true); return false; }
    try {
      ops.queueAction(a, kind, id, payload || {});
      a.persist(); a.closeModal(); a.render();
      a.toast(({ call: 'Patient called · simulated callout.', recall: 'Patient recalled · simulated callout.', absent: 'Patient marked temporarily absent.', rejoin: 'Patient rejoined the queue.', pause: 'Queue paused.', resume: 'Queue resumed.' }[kind] || 'Queue updated.'));
      return true;
    } catch (error) {
      if (form) a.formError(error.message || 'This queue action is no longer available.');
      else a.toast(error.message || 'This queue action is no longer available.', true);
      return false;
    }
  }

  function handleQueueAction(id, next, a) {
    const v = ownVisit(id, a);
    if (!v) { a.toast('Choose a visit assigned to the selected physician.', true); return; }
    if (v.date !== a.today()) { a.toast('Queue actions are available for today’s visits.', true); return; }
    if (next === 'called') {
      if (operations(a)?.outOfOrder?.(a, v)) queueReasonModal('call', id, a);
      else performQueueAction('call', id, {}, a);
      return;
    }
    a.transition(v.id, next);
    if (next === 'in-consultation' && v.status === 'in-consultation') openEncounter(v.id, a);
  }

  function action(name, id, element, a) {
    if (!name.startsWith('clinical-')) return false;
    if (name === 'clinical-open') { openEncounter(id, a); return true; }
    if (name === 'clinical-patient') { patientHistory(id, a); return true; }
    if (name === 'clinical-call') { handleQueueAction(id, 'called', a); return true; }
    if (name === 'clinical-start') { handleQueueAction(id, 'in-consultation', a); return true; }
    if (name === 'clinical-queue-pause') { queueReasonModal('pause', id, a); return true; }
    if (name === 'clinical-queue-absent') { queueReasonModal('absent', id, a); return true; }
    if (['clinical-queue-resume', 'clinical-queue-recall', 'clinical-queue-rejoin'].includes(name)) { performQueueAction(name.replace('clinical-queue-', ''), id, {}, a); return true; }
    if (name === 'clinical-documentation') { a.ui.documentationCase = id || 'all'; a.ui.documentationTab = 'open'; a.closeModal(); a.navigate('documentation'); return true; }
    if (name === 'clinical-doc-open') { documentTaskModal(element.dataset.case, id, a); return true; }
    if (name === 'clinical-doc-tab') { if (['open', 'completed', 'all'].includes(id)) a.ui.documentationTab = id; a.render(); return true; }
    if (name === 'clinical-doc-clear') { a.ui.documentationCase = 'all'; a.ui.documentationTab = 'open'; a.ui.search = ''; const search = a.$('#global-search'); if (search) search.value = ''; a.render(); return true; }
    if (name === 'clinical-tab') { if (['all', 'drafts', 'completed'].includes(id)) a.ui.clinicalTab = id; a.render(); return true; }
    if (name === 'clinical-today') { a.ui.date = a.today(); a.render(); return true; }
    if (name === 'clinical-prev-date' || name === 'clinical-next-date') {
      const delta = name === 'clinical-next-date' ? 1 : -1;
      a.ui.date = operations(a).shiftDate(selectedDate(a), delta); a.render(); return true;
    }
    if (name === 'clinical-save-draft' || name === 'clinical-finish') {
      const form = a.$('#clinical-note-form');
      if (!form || form.dataset.visit !== id || !ownVisit(id, a)) { a.toast('Open the current consultation again before saving.', true); return true; }
      form.dataset.intent = name === 'clinical-finish' ? 'complete' : 'draft';
      form.requestSubmit(); return true;
    }
    return false;
  }

  function change(event, a) {
    if (event.target.id === 'clinical-clinician') {
      if (!a.doctor(event.target.value)) return true;
      a.ui.clinician = event.target.value; a.ui.clinicalTab = 'all'; a.ui.documentationCase = 'all'; a.ui.search = '';
      const search = a.$('#global-search'); if (search) search.value = '';
      const url = new URL(window.location.href); url.searchParams.set('doctor', a.ui.clinician); window.history.replaceState(null, '', url);
      a.render(); return true;
    }
    if (event.target.id === 'clinical-date') {
      a.ui.date = event.target.value || a.today(); a.render(); return true;
    }
    if (event.target.id === 'clinical-doc-case-filter') { a.ui.documentationCase = event.target.value; a.render(); return true; }
    return false;
  }

  function input(event, a) {
    if (event.target.closest('#clinical-document-response-form, #clinical-queue-reason-form')) {
      const error = a.$('#form-message'); if (error) error.hidden = true; return true;
    }
    if (!event.target.closest('#clinical-note-form')) return false;
    const label = a.$('#clinical-save-state');
    if (label) { label.textContent = 'Unsaved changes'; label.classList.add('unsaved'); }
    return true;
  }

  function submit(form, data, a) {
    if (form.id === 'clinical-queue-reason-form') {
      const reason = String(data.reason || '').trim();
      if (reason.length < 3 || reason.length > 300) { a.formError('Enter a reason between 3 and 300 characters.'); return true; }
      performQueueAction(form.dataset.kind, form.dataset.record, { reason }, a, true);
      return true;
    }
    if (form.id === 'clinical-document-response-form') {
      const ops = operations(a), c = ops?.getCase?.(a, form.dataset.case), response = String(data.response || '').trim();
      if (!c || c.doctorId !== a.ui.clinician) { a.formError('This task is no longer assigned to the selected provider.'); return true; }
      if (response.length < 10 || response.length > 4000) { a.formError('Enter a documentation response between 10 and 4,000 characters.'); return true; }
      const doc = (c.documents || []).find(item => item.id === form.dataset.document);
      if (!doc || Number(form.dataset.revision) !== Number(doc.revision || 0)) { a.formError('This document changed in another workspace. Close and reopen the task before saving.'); return true; }
      try {
        ops.act(a, c.id, 'doctor-response', { documentId: doc.id, doctorId: a.ui.clinician, response, revision: Number(form.dataset.revision) });
        a.persist(); a.closeModal(); a.render(); a.toast('Response saved for the coordinator · simulation only.');
      } catch (error) { a.formError(error.message || 'This documentation task could not be updated.'); }
      return true;
    }
    if (form.id !== 'clinical-note-form') return false;
    const v = ownVisit(form.dataset.visit, a);
    if (!v || v.status !== 'in-consultation' || v.date !== a.today()) { a.formError('This consultation is no longer open for editing. Reopen the visit to review its status.'); return true; }
    if (Number(form.dataset.revision || 0) !== (Number(v.clinical?.revision) || 0)) { a.formError('This note was changed in another view. Close and reopen the consultation to review the latest version before saving.'); return true; }
    const complete = form.dataset.intent === 'complete';
    const next = Object.fromEntries(clinicalFields.map(key => [key, String(data[key] || '').trim()]));
    if (next.reason.length > 1500 || ['assessment', 'plan', 'orders'].some(k => next[k].length > 4000)) { a.formError('One of the note fields is longer than its permitted length.'); return true; }
    if (complete && (!next.reason || !next.assessment || !next.plan)) { a.formError('Add the reason for visit, findings and assessment, and plan before completing. You can save an unfinished note as a draft.'); return true; }
    if (next.followUpDate) {
      const date = new Date(next.followUpDate + 'T12:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(next.followUpDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== next.followUpDate || next.followUpDate < a.today()) { a.formError('Choose today or a future date for follow-up, or leave it blank.'); return true; }
    }
    const now = new Date().toISOString();
    v.clinical = { ...(v.clinical || {}), ...next, authorId: a.ui.clinician, savedAt: now, revision: (Number(v.clinical?.revision) || 0) + 1, finalizedAt: complete ? now : null };
    form.dataset.revision = String(v.clinical.revision);
    a.log(a.patient(v.patientId).name + ' · consultation ' + (complete ? 'documented' : 'draft saved'), 'appointment');
    if (complete) {
      a.ensureInvoice(v);
      a.transition(v.id, 'completed');
      if (v.status === 'completed') openEncounter(v.id, a);
    } else {
      a.persist(); a.render();
      const label = a.$('#clinical-save-state');
      if (label) { label.textContent = 'Draft saved just now'; label.classList.remove('unsaved'); }
      const error = a.$('#form-message'); if (error) error.hidden = true;
      a.toast('Consultation draft saved.');
    }
    return true;
  }

  window.CareDeskProvider = { normalize, render, action, change, input, submit };
})();
