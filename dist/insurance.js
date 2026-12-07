/* CareDesk Insurance Desk. All case changes use the shared simulated workflow engine. */
(() => {
  'use strict';

  const routeLabels = { private: 'Private / TPA', government: 'AP government scheme' };
  const ownerLabels = { patient: 'Patient / attendant', doctor: 'Treating doctor / MEDCO', billing: 'Billing team', coordinator: 'Insurance coordinator', payer: 'Payer / scheme reviewer' };
  const stateLabels = { 'not-started': 'Not started', draft: 'Preparing', submitted: 'Awaiting decision', query: 'Query received', approved: 'Approved', declined: 'Declined', paid: 'Payment recorded', unverified: 'Not verified', pending: 'Not verified', verified: 'Verified' };
  let lastRenderedCase = '';
  const ops = () => window.CareDeskOps;
  const cases = a => Array.isArray(a.db.insuranceCases) ? a.db.insuranceCases : [];
  const ownerName = owner => ownerLabels[owner] || owner || 'Insurance coordinator';
  const person = (c, a) => a.patient(c.patientId) || { id: c.patientId, name: 'Patient record unavailable' };
  const tone = value => ['approved', 'verified', 'paid', 'reviewed', 'success', 'teal', 'green'].includes(value) ? 'teal' : ['submitted', 'received', 'blue'].includes(value) ? 'blue' : ['declined', 'danger', 'rose', 'red'].includes(value) ? 'rose' : ['query', 'missing', 'warning', 'amber', 'attention'].includes(value) ? 'amber' : 'muted';
  const tag = (label, color, a) => '<span class="ins-tag ' + tone(color) + '">' + a.esc(label) + '</span>';
  const phaseFor = c => c.discharge?.status && c.discharge.status !== 'not-started' ? 'discharge' : 'preauth';
  const providerHref = c => '/provider/?doctor=' + encodeURIComponent(c.doctorId || '') + '&case=' + encodeURIComponent(c.id) + '#documentation';
  const docList = (c, phase) => (ops().required(c, phase) || []).filter(Boolean);
  const timestamp = value => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 'Time unavailable' : d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' IST';
  };

  function normalize(a) {
    if (!['all', 'private', 'government'].includes(a.ui.insuranceFilter)) a.ui.insuranceFilter = 'all';
    if (!['all', 'attention', 'submitted', 'paid'].includes(a.ui.insuranceStage)) a.ui.insuranceStage = 'all';
    if (!a.ui.insuranceInitialized) {
      const incoming = new URLSearchParams(window.location.search).get('case');
      if (incoming && cases(a).some(c => c.id === incoming)) a.ui.insuranceCase = incoming;
      a.ui.insuranceInitialized = true;
    }
    if (!cases(a).some(c => c.id === a.ui.insuranceCase)) a.ui.insuranceCase = cases(a).find(c => c.id === 'AP-104')?.id || cases(a)[0]?.id || '';
  }

  function needsAttention(c) {
    return c.claim?.status !== 'paid' && c.preauth?.status !== 'declined' && ![c.preauth?.status, c.discharge?.status, c.claim?.status].includes('submitted');
  }

  function filtered(a) {
    const query = String(a.ui.search || '').trim().toLowerCase();
    return cases(a).filter(c => {
      const p = person(c, a);
      const match = !query || [c.id, p.name, p.id, p.phone, c.payerName, c.memberId, c.packageLabel, c.programme].join(' ').toLowerCase().includes(query);
      return match && (a.ui.insuranceFilter === 'all' || c.route === a.ui.insuranceFilter) &&
        (a.ui.insuranceStage === 'all' || a.ui.insuranceStage === 'attention' && needsAttention(c) || a.ui.insuranceStage === 'submitted' && [c.preauth?.status, c.discharge?.status, c.claim?.status].includes('submitted') || a.ui.insuranceStage === 'paid' && c.claim?.status === 'paid');
    });
  }

  function summary(c, a) {
    return ops().summary(c, a) || { label: 'Preparing case', tone: 'muted', owner: c.owner, nextAction: 'Review case', phase: phaseFor(c) };
  }

  function caseCard(c, a) {
    const p = person(c, a), s = summary(c, a), selected = c.id === a.ui.insuranceCase;
    return '<button class="ins-case-card' + (selected ? ' selected' : '') + '" data-action="insurance-select" data-id="' + a.esc(c.id) + '" aria-pressed="' + selected + '">' +
      '<span class="ins-case-card-top">' + a.avatar(p, c.route === 'government' ? 'teal' : 'blue') + '<span class="ins-case-person"><strong>' + a.esc(p.name) + '</strong><span>' + a.esc(c.id) + ' · ' + a.esc(routeLabels[c.route] || c.route) + '</span></span>' + a.icon('chevron') + '</span>' +
      '<span class="ins-case-payer">' + a.esc(c.payerName || c.programme) + '</span><span class="ins-case-card-state">' + tag(s.label, s.tone, a) + '<strong>' + a.money(c.requestedAmount) + '</strong></span>' +
      '<span class="ins-case-next"><span>Next</span>' + a.esc(s.nextAction || 'Review case') + '</span><span class="ins-case-owner">' + a.icon('users') + a.esc(ownerName(s.owner || c.owner)) + '</span></button>';
  }

  function worklist(list, a) {
    return '<section class="panel ins-worklist" aria-label="Insurance case worklist"><div class="panel-header"><div><h2 class="panel-title">Case worklist <span class="badge">' + list.length + '</span></h2><p class="panel-subtitle">One owner. One next action.</p></div></div>' +
      '<div class="ins-route-tabs" role="group" aria-label="Filter cases by funding route">' + [['all', 'All cases'], ['private', 'Private / TPA'], ['government', 'AP schemes']].map(([id, label]) => '<button class="ins-route-tab' + (a.ui.insuranceFilter === id ? ' active' : '') + '" data-action="insurance-filter" data-id="' + id + '" aria-pressed="' + (a.ui.insuranceFilter === id) + '">' + label + '</button>').join('') + '</div>' +
      '<div class="ins-list-toolbar"><label for="insurance-stage-filter">Show</label><select class="select" id="insurance-stage-filter">' + [['all', 'Every stage'], ['attention', 'Needs hospital action'], ['submitted', 'Awaiting payer response'], ['paid', 'Payment recorded']].map(([value, label]) => '<option value="' + value + '"' + (value === a.ui.insuranceStage ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></div>' +
      '<div class="ins-case-list">' + (list.length ? list.map(c => caseCard(c, a)).join('') : a.empty('No matching cases', 'Try another route, stage or patient search.', a.btn('Clear filters', 'insurance-clear', '', 'secondary small'))) + '</div><div class="ins-worklist-foot">Search patient names, case IDs or payers above.</div></section>';
  }

  function journey(c, a) {
    const stages = [['Eligibility', c.eligibility?.status || 'unverified'], ['Preauthorization', c.preauth?.status || 'draft'], ['Discharge', c.discharge?.status || 'not-started'], ['Claim & payment', c.claim?.status || 'not-started']];
    return '<div class="ins-journey" aria-label="Separate insurance case stages">' + stages.map(([label, state], i) => '<div class="ins-journey-step ' + tone(state) + '"><span class="ins-journey-number">' + (['verified', 'approved', 'paid'].includes(state) ? a.icon('check') : i + 1) + '</span><span><strong>' + label + '</strong><span>' + a.esc(stateLabels[state] || state) + '</span></span></div>').join('') + '</div>';
  }

  function assistant(c, a) {
    const reviewed = !!c.assistantReview?.at;
    const actionable = !['paid'].includes(c.claim?.status) && c.preauth?.status !== 'declined' && ['draft', 'query'].includes(c[phaseFor(c)]?.status);
    const items = reviewed ? ops().review(c, a) || [] : [];
    return '<section class="ins-assistant"><div class="ins-section-top"><div class="ins-assistant-title"><span class="ins-assistant-icon">' + a.icon('sparkle') + '</span><div><h3>Workflow assistant <span>· simulated</span></h3><p>' + (reviewed ? 'Last run ' + a.esc(a.ago(c.assistantReview.at)) + ' · current checklist shown below' : actionable ? 'Review the checklist and assign missing evidence to its owner.' : 'Recorded evidence is preserved for this stage.') + '</p></div></div>' + (actionable ? a.btn(reviewed ? 'Review again' : 'Review case', 'insurance-assistant', c.id, 'secondary small', 'sparkle') : tag('Packet recorded', 'muted', a)) + '</div>' +
      (reviewed ? items.length ? '<ul class="ins-assistant-items">' + items.slice(0, 4).map(item => '<li><span class="ins-item-dot"></span><div>' + a.esc(item.text) + '<span>' + a.esc(ownerName(item.owner)) + '</span></div></li>').join('') + '</ul>' + (items.length > 4 ? '<p class="ins-small-copy">' + (items.length - 4) + ' more items in the checklist.</p>' : '') : '<p class="ins-assistant-clear">' + a.icon('checkCircle') + 'The current review found no missing items. A coordinator still reviews each submission.</p>' : '') + '</section>';
  }

  function documentRow(d, c, a) {
    const task = (c.tasks || []).find(t => t.documentId === d.id && t.status === 'open');
    const current = d.phase === phaseFor(c), phaseState = c[d.phase]?.status;
    const editable = current && ['draft', 'query'].includes(phaseState) && c.claim?.status !== 'paid' && c.preauth?.status !== 'declined';
    let action = '';
    if (d.status === 'reviewed') action = '<span class="ins-doc-reviewed">' + a.icon('checkCircle') + 'Reviewed</span>';
    else if (!editable) action = '<span class="ins-doc-locked">' + (!current && d.phase === 'discharge' && c.discharge?.status === 'not-started' ? 'Upcoming stage' : 'Packet locked') + '</span>';
    else if (d.owner === 'doctor') action = '<a class="button secondary small" href="' + a.esc(providerHref(c)) + '">' + a.icon('stethoscope') + 'Open provider task</a>';
    else if (d.status === 'missing') action = '<button class="button secondary small" data-action="insurance-document" data-id="' + a.esc(c.id) + '" data-document="' + a.esc(d.id) + '">' + a.icon('plus') + 'Add sample document</button>';
    else if (d.status === 'received') action = '<button class="button secondary small" data-action="insurance-review-document" data-id="' + a.esc(c.id) + '" data-document="' + a.esc(d.id) + '">' + a.icon('check') + 'Review document</button>';
    return '<div class="ins-doc-row"><span class="ins-doc-mark ' + tone(d.status) + '">' + a.icon(d.status === 'reviewed' ? 'check' : d.owner === 'doctor' ? 'stethoscope' : 'receipt') + '</span><div class="ins-doc-copy"><strong>' + a.esc(d.label) + '</strong><span>' + a.esc(ownerName(d.owner)) + ' · ' + (d.status === 'received' ? 'Awaiting review' : d.status === 'missing' ? task ? 'Task assigned' : 'Evidence missing' : 'Checked by reviewer') + '</span>' +
      (d.note ? '<details class="ins-evidence"><summary>View sample evidence</summary><p>' + a.esc(d.note) + '</p></details>' : '') + '</div><div class="ins-doc-action">' + action + '</div></div>';
  }

  function checklist(c, a) {
    const phase = a.ui.insurancePhase || phaseFor(c), docs = docList(c, phase), completed = docs.filter(d => d.status === 'reviewed').length;
    return '<section class="ins-section ins-checklist"><div class="ins-section-top"><div><h3>Evidence checklist</h3><p>' + completed + ' of ' + docs.length + ' reviewed · ' + a.esc(c.ruleVersion || 'Demo checklist v1') + '</p></div><span class="ins-version">Versioned requirements</span></div>' +
      '<div class="ins-checklist-tabs" role="group" aria-label="Evidence phase">' + [['preauth', 'Preauthorization'], ['discharge', 'Discharge & claim']].map(([value, label]) => '<button class="ins-checklist-tab' + (phase === value ? ' active' : '') + '" data-action="insurance-phase" data-id="' + value + '" aria-pressed="' + (phase === value) + '">' + label + '</button>').join('') + '</div>' +
      (phase === 'discharge' && c.discharge?.status === 'not-started' ? '<p class="ins-phase-hint">Upcoming checklist. These items do not block preauthorization.</p>' : '') +
      '<div class="ins-checklist-progress" role="progressbar" aria-label="Documents reviewed" aria-valuenow="' + completed + '" aria-valuemin="0" aria-valuemax="' + Math.max(1, docs.length) + '"><span style="width:' + (docs.length ? Math.round(completed / docs.length * 100) : 0) + '%"></span></div>' +
      (docs.length ? docs.map(d => documentRow(d, c, a)).join('') : '<p class="ins-small-copy">No documents required for this phase.</p>') + (c.requirementsNote ? '<p class="ins-checklist-note">' + a.esc(c.requirementsNote) + '</p>' : '') + '</section>';
  }

  function submitButton(c, phase, label, a) {
    const missing = phase === 'claim' ? [] : docList(c, phase).filter(d => d.status !== 'reviewed');
    const unverified = c.eligibility?.status !== 'verified';
    const disabled = unverified || missing.length > 0;
    return '<div class="ins-submit-ready"><p>' + (unverified ? 'Verify eligibility before preparing a submission.' : missing.length ? 'Review ' + missing.length + ' remaining document' + (missing.length === 1 ? '' : 's') + ' before submitting.' : 'Evidence is ready for the coordinator’s final review.') + '</p><button class="button primary" data-action="insurance-submit-review" data-id="' + a.esc(c.id) + '" data-phase="' + phase + '"' + (disabled ? ' disabled' : '') + '>' + a.icon('checkCircle') + a.esc(label) + '</button></div>';
  }

  function simulator(title, content, a) {
    return '<section class="ins-simulator"><div class="ins-simulator-heading">' + a.icon('reset') + '<strong>' + a.esc(title) + '</strong><span>Demo controls</span></div><p>Choose a fictional response to explore the next workflow step.</p><div class="ins-simulator-actions">' + content + '</div></section>';
  }

  function nextStep(c, a) {
    const s = summary(c, a), pre = c.preauth?.status, discharge = c.discharge?.status, claim = c.claim?.status;
    let content = '';
    if (claim === 'paid') {
      content = '<div class="ins-payment-complete">' + a.icon('checkCircle') + '<div><strong>' + a.money(c.claim.paidAmount) + ' · simulated payment recorded</strong><p>' + a.esc(c.claim.paymentReference || c.claim.reference || 'Claim reconciled') + ' · tracked separately from the OPD invoice.</p></div></div>';
    } else if (pre === 'declined') {
      content = '<div class="ins-decision-note rose"><strong>Preauthorization declined in this simulation</strong><p>' + a.esc(c.preauth.reason || c.preauth.conditions || 'Review the decision in the case activity with the coordinator.') + '</p></div>';
    } else if (claim === 'submitted') {
      content = simulator('Claim response simulator', a.btn('Simulate payment', 'insurance-settle', c.id, 'secondary small', 'wallet'), a);
    } else if (discharge === 'approved') {
      content = submitButton(c, 'claim', 'Review & submit claim', a);
    } else if (discharge === 'submitted') {
      content = simulator('Discharge response simulator', a.btn('Simulate discharge approval', 'insurance-discharge-approve', c.id, 'secondary small', 'checkCircle'), a);
    } else if (pre === 'approved' && discharge && discharge !== 'not-started') {
      content = submitButton(c, 'discharge', 'Review & submit discharge', a);
    } else if (pre === 'approved') {
      content = '<div class="ins-submit-ready"><p>Prepare the discharge documents to continue toward the claim.</p>' + a.btn('Prepare discharge packet', 'insurance-prepare-discharge', c.id, 'primary', 'receipt') + '</div>';
    } else if (pre === 'submitted') {
      content = simulator('Payer response simulator', a.btn('Simulate query', 'insurance-payer-query', c.id, 'secondary small', 'help') + a.btn('Simulate approval', 'insurance-payer-approve', c.id, 'secondary small', 'check') + a.btn('Simulate decline', 'insurance-payer-decline', c.id, 'ghost small'), a);
    } else {
      if (c.eligibility?.status !== 'verified') content += '<div class="ins-verify-row"><div><strong>Eligibility verification</strong><p>Record a fictional verification reference for this route.</p></div>' + a.btn('Simulate verification', 'insurance-verify', c.id, 'secondary small', 'checkCircle') + '</div>';
      content += submitButton(c, 'preauth', pre === 'query' ? 'Review & resubmit preauthorization' : 'Review & submit preauthorization', a);
    }
    return '<section class="ins-section ins-next-section"><div class="ins-section-top"><div><h3>Next action</h3><p>' + a.esc(s.nextAction || 'Review case') + '</p></div>' + tag(ownerName(s.owner || c.owner), 'muted', a) + '</div>' + content + '</section>';
  }

  function timeline(c, a) {
    const events = [...(c.timeline || [])].sort((x, y) => new Date(y.at) - new Date(x.at));
    const visible = a.ui.insuranceTimeline ? events : events.slice(0, 4);
    return '<section class="ins-section ins-timeline"><div class="ins-section-top"><h3>Case activity</h3><span class="ins-small-copy">' + events.length + ' recorded events</span></div><ol>' + visible.map(event => '<li><span class="ins-timeline-dot"></span><div><p>' + a.esc(event.message) + '</p><span>' + a.esc(event.actor || 'CareDesk demo') + ' · ' + a.esc(timestamp(event.at)) + '</span></div></li>').join('') + '</ol>' +
      (events.length > 4 ? a.btn(a.ui.insuranceTimeline ? 'Show recent activity' : 'Show all activity', 'insurance-timeline', '', 'ghost small') : '') + '</section>';
  }

  function references(c, a) {
    const entries = [['Eligibility verification', c.eligibility?.reference], ['Preauthorization submission', c.preauth?.reference], ['Preauthorization decision', c.preauth?.decisionReference], ['Discharge submission', c.discharge?.reference], ['Final authorization', c.discharge?.decisionReference], ['Claim submission', c.claim?.reference], ['Payment record', c.claim?.paymentReference]].filter(([, value]) => value);
    return entries.length ? '<details class="ins-reference-log"><summary>Submission & decision references <span>' + entries.length + '</span></summary><dl>' + entries.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + a.esc(value) + '</dd></div>').join('') + '</dl><p>All references are generated by the demo simulator.</p></details>' : '';
  }

  function detail(c, a) {
    const p = person(c, a), doctor = a.doctor(c.doctorId), v = a.visit(c.visitId), s = summary(c, a);
    const reference = c.eligibility?.reference;
    return '<article class="panel ins-detail" id="insurance-case-detail" tabindex="-1" aria-label="Selected insurance case"><header class="ins-detail-header"><div class="ins-detail-person">' + a.avatar(p, c.route === 'government' ? 'teal' : 'blue', 'large') + '<div><div class="ins-case-eyebrow">' + a.esc(c.id) + ' · ' + a.esc(routeLabels[c.route] || c.route) + '</div><h2>' + a.esc(p.name) + '</h2><p>' + a.esc(p.id) + ' · ' + a.esc(doctor?.name || 'Provider unassigned') + '</p></div></div>' + tag(s.label, s.tone, a) + '</header>' +
      '<div class="ins-case-facts"><div><span>' + (c.route === 'government' ? 'Scheme / programme' : 'Insurer / TPA') + '</span><strong>' + a.esc(c.payerName || c.programme) + '</strong>' + (c.programme && c.programme !== c.payerName ? '<small>' + a.esc(c.programme) + '</small>' : '') + '</div><div><span>Requested amount</span><strong class="ins-money">' + a.money(c.requestedAmount) + '</strong><small>Fictional case estimate</small></div><div><span>Treatment / package</span><strong>' + a.esc(c.packageLabel || 'Not recorded') + '</strong><small>' + a.esc(c.memberId || 'Member ID pending') + '</small></div><div><span>Linked visit</span><strong>' + a.esc(c.visitId) + (v?.token ? ' · Token ' + a.esc(v.token) : '') + '</strong><small>Patient queue continues independently</small></div></div>' +
      journey(c, a) + (reference ? '<div class="ins-reference">' + a.icon('checkCircle') + 'Eligibility reference: ' + a.esc(reference) + ' · simulated</div>' : '') +
      (c.preauth?.status === 'approved' ? '<div class="ins-authorization"><div><strong>Preauthorization · ' + a.money(c.preauth.approvedAmount) + '</strong><span>' + a.esc(c.preauth.decisionReference || c.preauth.reference || 'Simulation approved') + '</span></div><p>' + a.esc(c.preauth.conditions || 'Review the recorded authorization conditions before proceeding.') + '</p><span>Approval and claim payment are tracked separately.</span></div>' : '') +
      '<div class="ins-detail-body">' + assistant(c, a) + nextStep(c, a) + checklist(c, a) + '<div class="ins-provider-handoff"><div>' + a.icon('stethoscope') + '<span><strong>Clinical evidence belongs with the provider</strong><span>Doctor / MEDCO tasks stay linked to this case.</span></span></div><a class="button ghost small" href="' + a.esc(providerHref(c)) + '">Provider tasks' + a.icon('chevron') + '</a></div>' + references(c, a) + timeline(c, a) + '</div></article>';
  }

  function render(route, a) {
    if (route !== 'insurance') return '';
    normalize(a);
    if (!ops()) return '<div class="insurance-workspace">' + a.empty('Insurance workflows are loading', 'Reload this preview to load the workflow module.') + '</div>';
    const all = cases(a);
    if (lastRenderedCase && a.ui.insuranceCase !== lastRenderedCase && all.some(c => c.id === a.ui.insuranceCase) && !filtered(a).some(c => c.id === a.ui.insuranceCase)) {
      a.ui.insuranceFilter = 'all'; a.ui.insuranceStage = 'all'; a.ui.search = '';
      const search = a.$('#global-search'); if (search) search.value = '';
    }
    const list = filtered(a);
    if (list.length && !list.some(c => c.id === a.ui.insuranceCase)) { a.ui.insuranceCase = list[0].id; a.ui.insurancePhase = ''; a.ui.insuranceTimeline = false; }
    const selected = list.find(c => c.id === a.ui.insuranceCase);
    lastRenderedCase = a.ui.insuranceCase;
    const awaiting = all.filter(c => [c.preauth?.status, c.discharge?.status, c.claim?.status].includes('submitted')).length;
    return '<div class="insurance-workspace">' +
      '<section class="page-heading ins-heading"><div><div class="eyebrow">ANDHRA PRADESH · INSURANCE DESK</div><h1 class="page-title">Every case. A clear next step.</h1><p class="subtitle">Private insurance, TPAs and AP schemes in one coordinated worklist.</p></div><div class="heading-actions">' + a.btn('Create case', 'insurance-create', '', 'primary', 'plus') + '</div></section>' +
      '<div class="ins-demo-banner">' + a.icon('info') + '<span><strong>Fictional cases · no live payer submissions</strong><span>Explore verification, documents, approvals and claim payment with sample records.</span></span><span class="ins-location">AP pilot</span></div>' +
      '<div class="stats-grid ins-stats">' + a.statCard('Open cases', all.filter(c => c.claim?.status !== 'paid' && c.preauth?.status !== 'declined').length, 'Across both funding routes', 'receipt', 'blue') + a.statCard('Hospital action', all.filter(needsAttention).length, 'Documents, review or submission', 'users', 'amber') + a.statCard('Awaiting response', awaiting, 'Submitted to the simulator', 'clock', 'purple') + a.statCard('Payments recorded', all.filter(c => c.claim?.status === 'paid').length, 'Claim settlement, separate from OPD', 'checkCircle', 'teal') + '</div>' +
      '<div class="ins-layout">' + worklist(list, a) + (selected ? detail(selected, a) : '<section class="panel ins-empty-detail">' + a.empty('Your next case starts here', 'Create an insurance case from an existing patient visit.', a.btn('Create case', 'insurance-create', '', 'primary', 'plus')) + '</section>') + '</div><p class="ins-footnote">AP checklist requirements are versioned demo templates. Package eligibility, documents and payer decisions are configured per hospital and programme.</p></div>';
  }

  function getCase(id, a) {
    const c = ops().getCase(a, id);
    if (!c) throw new Error('This case is no longer available. Refresh the worklist.');
    return c;
  }

  function changed(a, c, message) {
    a.ui.insuranceCase = c.id;
    a.persist();
    a.render();
    if (message) a.toast(message);
  }

  function createModal(a) {
    const visitOptions = a.db.visits.filter(v => a.patient(v.patientId) && a.doctor(v.doctorId) && !['cancelled', 'no-show'].includes(v.status)).sort((x, y) => (y.date + y.time).localeCompare(x.date + x.time));
    if (!visitOptions.length) { a.toast('Register and book a patient visit before creating an insurance case.', true); return; }
    const body = '<form id="insurance-create-form">' + a.errorBox + '<div class="ins-form-note">' + a.icon('info') + '<span>Use fictional identifiers. This creates paperwork linked to a visit; the patient’s queue status stays independent.</span></div><div class="form-grid">' +
      '<div class="field full"><label for="ins-create-visit">Existing patient visit <span class="required">*</span></label><select id="ins-create-visit" name="visitId" required><option value="">Choose a patient and visit</option>' + visitOptions.map(v => '<option value="' + a.esc(v.id) + '">' + a.esc(a.patient(v.patientId).name + ' · ' + v.id + ' · ' + a.dateLabel(v.date) + ' · ' + a.doctor(v.doctorId).name) + '</option>').join('') + '</select></div>' +
      '<div class="field full"><label for="ins-create-route">Funding route <span class="required">*</span></label><select id="ins-create-route" name="route"><option value="private">Private insurance / TPA</option><option value="government">Dr NTR Vaidya Seva / AB PM-JAY — Andhra Pradesh</option></select><span class="field-hint" id="ins-create-route-hint">Select the responsible insurer or TPA for this case.</span></div>' +
      a.input('Payer / scheme name <span class="required">*</span>', 'payerName', 'text', '', 'required maxlength="100" placeholder="e.g. Sample Health TPA"') +
      a.input('Sample member / beneficiary ID <span class="required">*</span>', 'memberId', 'text', '', 'required maxlength="60" placeholder="DEMO-MEMBER-001"') +
      a.input('Treatment / package label <span class="required">*</span>', 'packageLabel', 'text', '', 'required maxlength="140" placeholder="Fictional treatment package"') +
      a.input('Requested amount (INR) <span class="required">*</span>', 'requestedAmount', 'number', '', 'required min="1" max="10000000" step="1" placeholder="50000"') + '</div><p class="ins-form-footnote">One selected funding route per case. Existing cases for this visit are checked before creation.</p></form>';
    a.openModal('Create an insurance case', 'Connect an existing visit to its paperwork and approval workflow.', body, a.formFooter('Create fictional case', 'insurance-create-form'), true);
  }

  function documentModal(c, documentId, a) {
    const d = (c.documents || []).find(x => x.id === documentId);
    if (!d || d.owner === 'doctor') throw new Error('Clinical documents are completed from the Provider Portal.');
    const body = '<form id="insurance-document-form" data-case="' + a.esc(c.id) + '" data-document="' + a.esc(d.id) + '" data-revision="' + c.revision + '">' + a.errorBox + '<div class="ins-form-note">' + a.icon('receipt') + '<span>Add a sample evidence note for this walkthrough. No files are uploaded and no OCR is performed.</span></div><div class="field"><label for="ins-document-note">Sample document note <span class="required">*</span></label><textarea id="ins-document-note" name="note" rows="4" maxlength="1500" required>' + a.esc('Fictional sample: ' + d.label + ' supplied for ' + c.id + '. Ready for coordinator review.') + '</textarea><span class="field-hint">Owner: ' + a.esc(ownerName(d.owner)) + '. The coordinator reviews this item separately.</span></div></form>';
    a.openModal('Add sample document', d.label + ' · ' + c.id, body, a.formFooter('Add sample document', 'insurance-document-form'));
  }

  function submissionModal(c, phase, a) {
    if (!['preauth', 'discharge', 'claim'].includes(phase)) throw new Error('Choose a valid submission phase.');
    const labels = { preauth: 'preauthorization', discharge: 'discharge authorization', claim: 'claim' };
    const docs = docList(c, phase === 'claim' ? 'discharge' : phase);
    const body = '<form id="insurance-submit-form" data-case="' + a.esc(c.id) + '" data-phase="' + phase + '" data-revision="' + c.revision + '">' + a.errorBox + '<div class="ins-submission-context"><strong>' + a.esc(person(c, a).name) + '</strong><span>' + a.esc(c.id + ' · ' + c.payerName) + '</span><span>' + a.money(c.requestedAmount) + ' requested · ' + a.esc(c.ruleVersion || 'Demo checklist v1') + '</span></div><div class="ins-submission-list">' + docs.map(d => '<div>' + a.icon(d.status === 'reviewed' ? 'checkCircle' : 'info') + '<span>' + a.esc(d.label) + '</span>' + tag(d.status === 'reviewed' ? 'Reviewed' : 'Needs review', d.status, a) + '</div>').join('') + '</div><label class="ins-review-confirm"><input id="insurance-review-confirm" type="checkbox" name="confirmed" value="yes" required><span>I reviewed this fictional case and its supporting evidence, and authorize this simulated ' + labels[phase] + ' submission.</span></label><p class="ins-form-footnote">This action records a demo submission and reference. It does not send anything to an insurer, TPA or government portal.</p></form>';
    a.openModal('Review ' + labels[phase] + ' submission', 'The coordinator’s review is required before every submission.', body, a.btn('Cancel', 'close-modal', '', 'secondary') + '<button type="submit" class="button primary" form="insurance-submit-form" id="insurance-submit-confirm" disabled>Submit simulation</button>', true);
  }

  function payerModal(c, decision, a) {
    const approval = decision === 'approve';
    const body = '<form id="insurance-payer-form" data-case="' + a.esc(c.id) + '" data-decision="' + decision + '" data-revision="' + c.revision + '">' + a.errorBox + '<div class="ins-form-note">' + a.icon('reset') + '<span>Response simulator for ' + a.esc(c.id) + '. This decision is fictional.</span></div><div class="form-grid">' +
      (approval ? a.input('Approved amount (INR)', 'amount', 'number', c.requestedAmount, 'required min="1" max="' + Number(c.requestedAmount) + '" step="1"') + '<div class="field full"><label for="ins-payer-conditions">Sample approval conditions</label><textarea id="ins-payer-conditions" name="conditions" rows="3" maxlength="1200">Fictional authorization for the reviewed treatment package, subject to final discharge and claim review.</textarea></div>' : '<div class="field full"><label for="ins-payer-reason">Sample decision reason <span class="required">*</span></label><textarea id="ins-payer-reason" name="reason" rows="3" maxlength="1200" required>Fictional decline for this walkthrough: the sample case does not meet the selected programme requirements.</textarea></div>') + '</div></form>';
    a.openModal(approval ? 'Simulate preauthorization approval' : 'Simulate preauthorization decline', 'A payer decision is distinct from claim settlement.', body, a.formFooter(approval ? 'Record simulated approval' : 'Record simulated decline', 'insurance-payer-form'));
  }

  function action(name, id, element, a) {
    if (!name.startsWith('insurance-')) return false;
    try {
      if (name === 'insurance-create') { createModal(a); return true; }
      if (name === 'insurance-select') {
        getCase(id, a); a.ui.insuranceCase = id; a.ui.insurancePhase = ''; a.ui.insuranceTimeline = false; a.render();
        if (window.matchMedia('(max-width: 1100px)').matches) requestAnimationFrame(() => a.$('#insurance-case-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        return true;
      }
      if (name === 'insurance-filter') { if (['all', 'private', 'government'].includes(id)) a.ui.insuranceFilter = id; a.render(); return true; }
      if (name === 'insurance-clear') { a.ui.insuranceFilter = 'all'; a.ui.insuranceStage = 'all'; a.ui.search = ''; const search = a.$('#global-search'); if (search) search.value = ''; a.render(); return true; }
      if (name === 'insurance-phase') { if (['preauth', 'discharge'].includes(id)) a.ui.insurancePhase = id; a.render(); return true; }
      if (name === 'insurance-timeline') { a.ui.insuranceTimeline = !a.ui.insuranceTimeline; a.render(); return true; }
      const c = getCase(id, a);
      if (name === 'insurance-document') { documentModal(c, element.dataset.document, a); return true; }
      if (name === 'insurance-submit-review') { submissionModal(c, element.dataset.phase, a); return true; }
      if (name === 'insurance-payer-approve' || name === 'insurance-payer-decline') { payerModal(c, name === 'insurance-payer-approve' ? 'approve' : 'decline', a); return true; }
      const actions = {
        'insurance-assistant': ['assistant', 'Workflow reviewed. Missing items are assigned to their owners.'],
        'insurance-verify': ['verify', 'Simulated eligibility verification recorded.'],
        'insurance-review-document': ['review-document', 'Document reviewed.'],
        'insurance-payer-query': ['payer-query', 'Simulated query received. The provider task is ready.'],
        'insurance-prepare-discharge': ['prepare-discharge', 'Discharge checklist activated.'],
        'insurance-discharge-approve': ['discharge-approve', 'Simulated discharge authorization recorded.'],
        'insurance-settle': ['settle', 'Simulated claim payment recorded separately from OPD billing.']
      };
      const entry = actions[name];
      if (!entry) return false;
      const result = ops().act(a, c.id, entry[0], name === 'insurance-review-document' ? { documentId: element.dataset.document } : {});
      if (name === 'insurance-prepare-discharge') a.ui.insurancePhase = 'discharge';
      if (name === 'insurance-payer-query') a.ui.insurancePhase = 'preauth';
      changed(a, result || c, entry[1]);
    } catch (error) { a.toast(error.message, true); }
    return true;
  }

  function change(event, a) {
    const el = event.target;
    if (el.id === 'insurance-stage-filter') { a.ui.insuranceStage = el.value; a.render(); return true; }
    if (el.id === 'insurance-review-confirm') { const button = a.$('#insurance-submit-confirm'); if (button) button.disabled = !el.checked; return true; }
    if (el.id === 'ins-create-route') {
      const payer = a.$('#f-payerName'), hint = a.$('#ins-create-route-hint');
      if (payer) {
        if (el.value === 'government') payer.value = 'Dr NTR Vaidya Seva / AB PM-JAY — Andhra Pradesh';
        else if (payer.value === 'Dr NTR Vaidya Seva / AB PM-JAY — Andhra Pradesh') payer.value = '';
        payer.placeholder = el.value === 'government' ? 'AP programme / scheme' : 'e.g. Sample Health TPA';
      }
      if (hint) hint.textContent = el.value === 'government' ? 'The applicable AP programme, package and beneficiary eligibility must be verified for each case.' : 'Select the responsible insurer or TPA for this case.';
      return true;
    }
    return false;
  }

  function input(event, a) {
    if (!event.target.closest('form[id^="insurance-"]')) return false;
    const error = a.$('#form-message');
    if (error) error.hidden = true;
    return true;
  }

  function submit(form, data, a) {
    if (!['insurance-create-form', 'insurance-document-form', 'insurance-submit-form', 'insurance-payer-form'].includes(form.id)) return false;
    try {
      let c;
      if (form.id === 'insurance-create-form') {
        c = ops().createCase(a, { visitId: data.visitId, route: data.route, payerName: String(data.payerName || '').trim(), memberId: String(data.memberId || '').trim(), packageLabel: String(data.packageLabel || '').trim(), requestedAmount: Number(data.requestedAmount) });
        a.ui.insuranceFilter = 'all'; a.ui.insuranceStage = 'all'; a.ui.insurancePhase = ''; a.ui.search = '';
        const search = a.$('#global-search'); if (search) search.value = '';
      } else {
        c = getCase(form.dataset.case, a);
        if (Number(form.dataset.revision) !== Number(c.revision)) throw new Error('This case changed in another view. Close and reopen this form to review the latest version.');
        if (form.id === 'insurance-document-form') c = ops().act(a, c.id, 'attach', { documentId: form.dataset.document, note: String(data.note || '').trim() });
        if (form.id === 'insurance-submit-form') {
          if (data.confirmed !== 'yes') throw new Error('Confirm your review before submitting this simulation.');
          const actionName = { preauth: 'submit-preauth', discharge: 'submit-discharge', claim: 'submit-claim' }[form.dataset.phase];
          if (!actionName) throw new Error('Choose a valid submission phase.');
          c = ops().act(a, c.id, actionName, { confirmed: true });
        }
        if (form.id === 'insurance-payer-form') c = ops().act(a, c.id, form.dataset.decision === 'approve' ? 'payer-approve' : 'payer-decline', form.dataset.decision === 'approve' ? { amount: Number(data.amount), conditions: String(data.conditions || '').trim() } : { reason: String(data.reason || '').trim() });
      }
      a.closeModal();
      changed(a, c, form.id === 'insurance-create-form' ? 'Fictional insurance case created.' : form.id === 'insurance-document-form' ? 'Sample document added. Ready for review.' : 'Simulated case update recorded.');
    } catch (error) { a.toast(error.message, true); }
    return true;
  }

  window.CareDeskInsurance = { normalize, render, action, change, input, submit };
})();
