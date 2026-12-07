/* Shared provider, referral and payer-network views. All records are fictional. */
(() => {
  'use strict';
  const model = () => window.CareDeskDirectoryData;
  const clean = value => String(value ?? '').trim();
  const facility = (a, id) => a.db.directory.facilities.find(item => item.id === id);
  const pending = a => a.db.directory.changes.filter(item => item.status === 'pending');
  const profile = (a, id) => model().getProfile(a, id) || {};
  const isAdmin = a => a.workspace === 'admin';
  const labels = { 'demo-reviewed': 'Sample reviewed', 'needs-review': 'Needs review', inactive: 'Inactive', accepting: 'Accepting referrals', confirm: 'Confirm availability', paused: 'Referrals paused', pending: 'Pending review', approved: 'Approved in demo', rejected: 'Declined in demo' };
  const tag = (a, value) => '<span class="directory-tag ' + a.esc(value) + '">' + a.esc(labels[value] || value) + '</span>';
  const date = (a, value) => value ? a.dateLabel(value, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not recorded';
  const languages = values => Array.isArray(values) ? values.join(', ') : clean(values);
  const textList = value => clean(value).split(',').map(clean).filter(Boolean);
  const revision = form => form.dataset.revision === '' ? undefined : Number(form.dataset.revision);

  function normalize(a) {
    if (!['ours', 'referrals', 'networks', 'changes'].includes(a.ui.directoryTab)) a.ui.directoryTab = 'ours';
    for (const key of ['directoryCity', 'directorySpecialty', 'directoryStatus', 'directoryFacility']) if (!a.ui[key]) a.ui[key] = 'all';
  }

  function select(a, id, label, options, selected, allLabel) {
    return '<label class="directory-filter" for="' + id + '"><span>' + label + '</span><select id="' + id + '" class="select" aria-label="' + a.esc(label) + '"><option value="all">' + allLabel + '</option>' + options.map(option => {
      const [value, text] = Array.isArray(option) ? option : [option, option];
      return '<option value="' + a.esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + a.esc(text) + '</option>';
    }).join('') + '</select></label>';
  }

  function matches(a, record, f, extra = []) {
    const q = clean(a.ui.search).toLowerCase();
    if (a.ui.directoryCity !== 'all' && f?.city !== a.ui.directoryCity) return false;
    if (a.ui.directoryFacility !== 'all' && f?.id !== a.ui.directoryFacility) return false;
    if (a.ui.directorySpecialty !== 'all' && record.specialty !== a.ui.directorySpecialty) return false;
    if (a.ui.directoryStatus !== 'all' && (record.verification || record.status) !== a.ui.directoryStatus) return false;
    return !q || [record.name, record.id, record.specialty, record.payer, record.product, record.services, f?.name, f?.city, f?.district, languages(record.languages), ...extra].join(' ').toLowerCase().includes(q);
  }

  function toolbar(a) {
    const tab = a.ui.directoryTab;
    if (tab === 'changes') return '';
    const all = tab === 'ours' ? a.db.doctors.map(d => ({ ...d, ...profile(a, d.id) })) : tab === 'referrals' ? a.db.directory.referrals : a.db.directory.networks;
    const relevant = tab === 'networks' ? a.db.directory.facilities : a.db.directory.facilities.filter(f => all.some(r => r.facilityId === f.id));
    const cities = [...new Set(relevant.map(f => f.city))].sort();
    const specialties = [...new Set(all.map(r => r.specialty).filter(Boolean))].sort();
    return '<div class="directory-toolbar"><label class="directory-search" for="directory-search">' + a.icon('search') + '<input id="directory-search" type="search" value="' + a.esc(a.ui.search) + '" placeholder="' + (tab === 'networks' ? 'Find a hospital, payer or service…' : 'Find a name, specialty, place or language…') + '" aria-label="Search shared directory"></label>' +
      select(a, 'directory-city', 'City', cities, a.ui.directoryCity, 'All cities') +
      (tab === 'networks' ? select(a, 'directory-facility', 'Facility', relevant.map(f => [f.id, f.name]), a.ui.directoryFacility, 'All facilities') : select(a, 'directory-specialty', 'Specialty', specialties, a.ui.directorySpecialty, 'All specialties')) +
      select(a, 'directory-status', 'Record status', [['demo-reviewed', 'Sample reviewed'], ['needs-review', 'Needs review'], ...(tab === 'networks' ? [['inactive', 'Inactive']] : [])], a.ui.directoryStatus, 'All records') + '</div>';
  }

  function sourceLine(a, item) {
    return '<div class="directory-source"><span>' + a.icon('clock') + 'Reviewed ' + a.esc(date(a, item.verifiedOn)) + '</span><span>' + a.esc(item.source || 'Source not recorded') + '</span></div>';
  }

  function providerCard(a, d) {
    const p = profile(a, d.id), f = facility(a, p.facilityId), state = a.providerState(d);
    const mine = a.workspace === 'provider' && a.ui.clinician === d.id;
    let actions = a.btn('View profile', 'directory-provider', d.id, 'secondary small');
    if (isAdmin(a)) actions += a.btn('Edit directory', 'directory-edit-provider', d.id, 'primary small', 'edit');
    else if (mine) actions += a.btn('Request update', 'directory-request', d.id, 'primary small', 'edit');
    else if (a.workspace === 'front-office') actions += d.active === false ? '<button class="button primary small" disabled>Booking inactive</button>' : a.btn('Book visit', 'directory-book', d.id, 'primary small', 'calendar');
    return '<article class="directory-card"><div class="directory-card-head">' + a.avatar(d, d.color, 'large') + '<div><span class="directory-overline">' + a.esc(d.id) + (mine ? ' · YOUR PROFILE' : ' · HOSPITAL PROVIDER') + '</span><h2>' + a.esc(d.name) + '</h2><p>' + a.esc(d.specialty) + '</p></div></div><div class="directory-status-row">' + a.status(state) + tag(a, p.verification || 'needs-review') + '</div><dl class="directory-facts"><div><dt>Practice</dt><dd>' + a.esc(f?.name || 'Branch not assigned') + '<span>' + a.esc(f?.city || '') + ' · Room ' + a.esc(d.room) + '</span></dd></div><div><dt>Languages</dt><dd>' + a.esc(languages(p.languages) || 'Not recorded') + '</dd></div><div><dt>OPD information</dt><dd>' + a.esc(p.opdHours || 'Confirm with the hospital') + '</dd></div><div><dt>Consultation</dt><dd>' + a.money(d.fee) + '</dd></div></dl>' + sourceLine(a, p) + '<div class="directory-card-actions">' + actions + '</div></article>';
  }

  function referralCard(a, r) {
    const f = facility(a, r.facilityId);
    return '<article class="directory-card"><div class="directory-card-head">' + a.avatar(r, 'purple', 'large') + '<div><span class="directory-overline">EXTERNAL REFERRAL · FICTIONAL</span><h2>' + a.esc(r.name) + '</h2><p>' + a.esc(r.specialty) + '</p></div></div><div class="directory-status-row">' + tag(a, r.verification) + tag(a, r.acceptingReferrals) + '</div><dl class="directory-facts"><div><dt>Facility</dt><dd>' + a.esc(f?.name || 'Not assigned') + '<span>' + a.esc(f?.city || '') + '</span></dd></div><div><dt>Languages</dt><dd>' + a.esc(languages(r.languages) || 'Not recorded') + '</dd></div><div><dt>Qualification</dt><dd>' + a.esc(r.qualification || 'Not recorded') + '</dd></div></dl>' + sourceLine(a, r) + '<div class="directory-card-actions">' + a.btn('Referral details', 'directory-referral', r.id, 'secondary small') + (isAdmin(a) ? a.btn('Edit record', 'directory-edit-referral', r.id, 'primary small', 'edit') : '') + '</div></article>';
  }

  function networkCard(a, n) {
    const f = facility(a, n.facilityId), outOfDate = (n.effectiveTo && n.effectiveTo < a.today()) || (n.effectiveFrom && n.effectiveFrom > a.today());
    return '<article class="directory-card directory-network-card"><div class="directory-card-head"><span class="stat-icon ' + (n.route === 'scheme' ? 'purple' : 'blue') + '">' + a.icon('hospital') + '</span><div><span class="directory-overline">' + (n.route === 'scheme' ? 'GOVERNMENT SCHEME' : 'PRIVATE / TPA') + ' · SAMPLE</span><h2>' + a.esc(n.payer) + '</h2><p>' + a.esc(f?.name || 'Facility not assigned') + ' · ' + a.esc(f?.city || '') + '</p></div></div><div class="directory-status-row">' + tag(a, n.status) + (outOfDate ? '<span class="directory-tag needs-review">Outside effective dates</span>' : '') + '</div><dl class="directory-facts"><div><dt>Product / package</dt><dd>' + a.esc(n.product) + '</dd></div><div><dt>Services</dt><dd>' + a.esc(n.services) + '</dd></div><div><dt>Effective dates</dt><dd>' + a.esc(date(a, n.effectiveFrom)) + ' – ' + a.esc(n.effectiveTo ? date(a, n.effectiveTo) : 'No end recorded') + '</dd></div></dl>' + sourceLine(a, n) + '<div class="directory-card-actions">' + a.btn('View network record', 'directory-network', n.id, 'secondary small') + (isAdmin(a) ? a.btn('Edit record', 'directory-edit-network', n.id, 'primary small', 'edit') : '') + '</div></article>';
  }

  function changesView(a) {
    const q = clean(a.ui.search).toLowerCase();
    const items = a.db.directory.changes.filter(item => (isAdmin(a) || item.doctorId === a.ui.clinician) && (!q || [a.doctor(item.doctorId)?.name, item.id, item.status].join(' ').toLowerCase().includes(q))).slice().sort((x, y) => y.requestedAt.localeCompare(x.requestedAt));
    return '<div class="directory-section-title"><div><h2>' + (isAdmin(a) ? 'Provider update requests' : 'My update requests') + '</h2><p>Approved changes become visible in the shared directory.</p></div></div>' + (items.length ? '<div class="directory-change-list">' + items.map(item => '<article class="directory-change"><div><span class="directory-overline">' + a.esc(item.id) + '</span><h3>' + a.esc(a.doctor(item.doctorId)?.name || item.doctorId) + '</h3><p>' + a.esc(Object.keys(item.changes).map(fieldLabel).join(', ')) + '</p><span class="secondary-text">Requested ' + a.esc(a.ago(item.requestedAt)) + '</span></div><div class="directory-change-actions">' + tag(a, item.status) + a.btn(isAdmin(a) && item.status === 'pending' ? 'Review changes' : 'View request', 'directory-change', item.id, 'secondary small') + '</div></article>').join('') + '</div>' : a.empty('No update requests yet', isAdmin(a) ? 'A provider can request profile or availability changes from their directory view.' : 'Use Request update on your profile to send changes for admin review.'));
  }

  function render(route, a) {
    if (route !== 'directory') return null;
    const tab = a.ui.directoryTab, admin = isAdmin(a), provider = a.workspace === 'provider';
    const requests = pending(a).filter(item => !provider || item.doctorId === a.ui.clinician);
    const findings = model().checks(a);
    const picker = provider ? '<div class="clinical-preview"><label for="clinical-clinician">Preview as</label><select class="select" id="clinical-clinician">' + a.db.doctors.map(d => '<option value="' + a.esc(d.id) + '"' + (a.ui.clinician === d.id ? ' selected' : '') + '>' + a.esc(d.name) + '</option>').join('') + '</select></div>' : '';
    let actions = a.btn('Sources', 'directory-sources', '', 'secondary', 'info') + (admin ? a.btn('Run directory review', 'directory-review', '', 'primary', 'sparkle') : provider ? a.btn('My profile', 'directory-provider', a.ui.clinician, 'primary', 'stethoscope') : '');
    const tabs = [['ours', 'Our providers', a.db.doctors.length], ['referrals', 'Referrals', a.db.directory.referrals.length], ['networks', 'Payer networks', a.db.directory.networks.length], ...((admin || provider) ? [['changes', provider ? 'My updates' : 'Update requests', requests.length]] : [])];
    let body = '', count = 0;
    if (tab === 'ours') {
      const list = a.db.doctors.filter(d => matches(a, { ...d, ...profile(a, d.id) }, facility(a, profile(a, d.id).facilityId), [d.room, profile(a, d.id).registrationNumber]));
      count = list.length; body = list.map(d => providerCard(a, d)).join('');
    } else if (tab === 'referrals') {
      const list = a.db.directory.referrals.filter(r => matches(a, r, facility(a, r.facilityId)));
      count = list.length; body = list.map(r => referralCard(a, r)).join('');
    } else if (tab === 'networks') {
      const list = a.db.directory.networks.filter(n => matches(a, n, facility(a, n.facilityId)));
      count = list.length; body = list.map(n => networkCard(a, n)).join('');
    }
    const add = admin ? tab === 'referrals' ? a.btn('Add referral provider', 'directory-add-referral', '', 'primary small', 'plus') : tab === 'networks' ? a.btn('Add network record', 'directory-add-network', '', 'primary small', 'plus') : tab === 'ours' ? a.btn('Add hospital provider', 'add-provider', '', 'primary small', 'plus') : '' : '';
    return '<div class="directory-page">' + a.heading('Provider directory', 'One shared view of your providers, referral partners and payer networks.', actions) + picker +
      '<div class="directory-banner"><span class="stat-icon teal">' + a.icon('users') + '</span><div><strong>Connected across all three workspaces</strong><p>' + (admin ? 'Maintain the directory and review provider-submitted changes.' : provider ? 'Review your profile and request updates. Administration approves changes to the shared record.' : 'Find a provider, book an internal visit or check referral and network details.') + '</p></div><span class="directory-demo-label">Fictional demo records</span></div>' +
      '<div class="directory-metrics"><div><span>Hospital providers</span><strong>' + a.db.doctors.length + '</strong></div><div><span>Referral providers</span><strong>' + a.db.directory.referrals.length + '</strong></div><div><span>Network records</span><strong>' + a.db.directory.networks.length + '</strong></div><div><span>' + (admin ? 'Review findings' : 'Pending updates') + '</span><strong>' + (admin ? findings.length : requests.length) + '</strong></div></div>' +
      '<section class="panel directory-panel"><div class="directory-tabs" role="group" aria-label="Directory view">' + tabs.map(([id, title, total]) => '<button class="directory-tab ' + (id === tab ? 'active' : '') + '" data-action="directory-tab" data-id="' + id + '" aria-pressed="' + (id === tab) + '">' + title + '<span>' + total + '</span></button>').join('') + '</div>' + toolbar(a) +
      (tab === 'changes' ? changesView(a) : '<div class="directory-results-heading"><span>' + count + ' matching ' + (tab === 'networks' ? 'network records' : 'providers') + '</span><div>' + a.btn('Clear filters', 'directory-clear', '', 'ghost small') + add + '</div></div>' + (body ? '<div class="directory-grid">' + body + '</div>' : a.empty('No matching directory records', 'Try another name, specialty, city or record status.', a.btn('Clear filters', 'directory-clear')))) + '</section>' +
      '<p class="directory-footnote">' + a.icon('info') + (tab === 'networks' ? 'Network records are illustrative. Patient eligibility, preauthorization and settlement are separate case decisions.' : tab === 'referrals' ? 'Referral details are fictional. Appointment availability is confirmed with the receiving facility.' : 'OPD hours are directory information. Appointment slots and token operations use the existing hospital schedule.') + '</p></div>';
  }

  function detailGrid(a, rows) {
    return '<dl class="directory-detail-grid">' + rows.map(([label, value]) => '<div><dt>' + a.esc(label) + '</dt><dd>' + a.esc(value || 'Not recorded') + '</dd></div>').join('') + '</dl>';
  }

  function providerDetail(a, id) {
    const d = a.doctor(id); if (!d) return a.toast('This provider is no longer available.', true);
    const p = profile(a, id), f = facility(a, p.facilityId), own = a.workspace === 'provider' && a.ui.clinician === id;
    let footer = a.btn('Close', 'close-modal');
    if (isAdmin(a)) footer += a.btn('Roster & fees', 'edit-provider', id, 'secondary') + a.btn('Edit directory', 'directory-edit-provider', id, 'primary');
    else if (own) footer += a.btn('Request update', 'directory-request', id, 'primary');
    else if (a.workspace === 'front-office' && d.active !== false) footer += a.btn('Book visit', 'directory-book', id, 'primary', 'calendar');
    a.openModal(d.name, d.specialty + ' · shared hospital provider', '<div class="directory-detail-head">' + a.avatar(d, d.color, 'large') + '<div>' + a.status(a.providerState(d)) + tag(a, p.verification || 'needs-review') + '<p>' + a.esc(f?.name || 'Branch not assigned') + ' · ' + a.esc(f?.city || '') + '</p></div></div>' + detailGrid(a, [
      ['Qualification', p.qualification], ['Languages', languages(p.languages)], ['Room', d.room], ['Consultation fee', a.money(d.fee)], ['Phone', d.phone], ['Email', d.email], ['OPD information', p.opdHours], ['Planned absence', d.status === 'Away' && d.awayDate >= a.today() ? date(a, d.awayDate) : 'None recorded'], ['Registration council', p.registrationCouncil], ['Registration number', p.registrationNumber], ['HPR ID', p.hprId || 'Not linked'], ['NMR ID', p.nmrId || 'Not linked'], ['Facility registry ID', f?.hfrId || 'Not linked'], ['Record source', p.source], ['Sample review date', date(a, p.verifiedOn)]
    ]) + '<div class="directory-inline-note"><strong>Facility network records</strong><p>Review payer participation for this branch separately from this clinician’s profile.</p>' + a.btn('See network records', 'directory-facility-networks', p.facilityId, 'secondary small') + '</div>', footer, true);
  }

  function referralDetail(a, id) {
    const r = a.db.directory.referrals.find(item => item.id === id); if (!r) return a.toast('This referral record is no longer available.', true);
    const f = facility(a, r.facilityId);
    a.openModal(r.name, 'Fictional external referral provider', '<div class="directory-status-row">' + tag(a, r.verification) + tag(a, r.acceptingReferrals) + '</div>' + detailGrid(a, [['Specialty', r.specialty], ['Qualification', r.qualification], ['Facility', f?.name], ['City / district', [f?.city, f?.district].filter(Boolean).join(' · ')], ['Languages', languages(r.languages)], ['Referral phone', r.phone], ['Referral email', r.email], ['Source', r.source], ['Sample review date', date(a, r.verifiedOn)]]) + '<div class="directory-inline-note"><p>Confirm the referral and appointment directly with the receiving facility. This demo does not send a referral.</p>' + a.btn('See network records', 'directory-facility-networks', r.facilityId, 'secondary small') + '</div>', a.btn('Close', 'close-modal') + (isAdmin(a) ? a.btn('Edit record', 'directory-edit-referral', id, 'primary') : ''), true);
  }

  function networkDetail(a, id) {
    const n = a.db.directory.networks.find(item => item.id === id); if (!n) return a.toast('This network record is no longer available.', true);
    const f = facility(a, n.facilityId);
    a.openModal(n.payer, 'Sample facility participation record', '<div class="directory-status-row">' + tag(a, n.status) + '</div>' + detailGrid(a, [['Facility / branch', f?.name], ['City', f?.city], ['Payer route', n.route === 'scheme' ? 'Government scheme' : 'Private / TPA'], ['Product / package', n.product], ['Services', n.services], ['Effective from', date(a, n.effectiveFrom)], ['Effective to', n.effectiveTo ? date(a, n.effectiveTo) : 'No end recorded'], ['Source', n.source], ['Sample review date', date(a, n.verifiedOn)]]) + '<div class="directory-inline-note"><strong>Patient approval is a separate workflow</strong><p>A directory record does not approve a patient’s treatment or mark an insurance claim paid.</p></div>', a.btn('Close', 'close-modal') + (isAdmin(a) ? a.btn('Edit record', 'directory-edit-network', id, 'primary') : a.workspace === 'front-office' ? a.btn('Open Insurance Desk', 'nav-insurance', '', 'primary') : ''), true);
  }

  function field(a, label, name, value, attrs = '', type = 'text') {
    return a.field('<label for="dir-' + name + '">' + label + '</label>', '<input id="dir-' + name + '" name="' + name + '" type="' + type + '" value="' + a.esc(value) + '" ' + attrs + '>');
  }
  function formSelect(a, label, name, values, selected, hint = '') {
    return a.field('<label for="dir-' + name + '">' + label + '</label>', '<select id="dir-' + name + '" name="' + name + '">' + values.map(([value, title]) => '<option value="' + a.esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + a.esc(title) + '</option>').join('') + '</select>', hint);
  }
  function formSource(a, record, network = false) {
    return '<h3 class="directory-form-heading">Source and sample review</h3><div class="form-grid">' + field(a, 'Source / evidence note', 'source', record.source || '', 'required maxlength="200" placeholder="e.g. Fictional hospital roster review"') + field(a, 'Sample review date', 'verifiedOn', record.verifiedOn || '', 'max="' + a.today() + '"', 'date') + formSelect(a, network ? 'Network record status' : 'Record status', network ? 'status' : 'verification', [['needs-review', 'Needs review'], ['demo-reviewed', 'Sample reviewed'], ...(network ? [['inactive', 'Inactive']] : [])], (network ? record.status : record.verification) || 'needs-review') + '</div>';
  }

  function providerForm(a, id, request = false) {
    const d = a.doctor(id); if (!d || (request ? a.workspace !== 'provider' || a.ui.clinician !== id : !isAdmin(a))) return a.toast('Open this action in the appropriate workspace.', true);
    const p = profile(a, id), away = d.status === 'Away' && d.awayDate >= a.today();
    const fields = '<div class="form-grid">' + field(a, 'Phone', 'phone', d.phone || '', 'maxlength="20"', 'tel') + field(a, 'Email', 'email', d.email || '', 'maxlength="100"', 'email') + field(a, 'Languages, separated by commas', 'languages', languages(p.languages), 'required maxlength="150"') + field(a, 'OPD hours / session information', 'opdHours', p.opdHours || '', 'required maxlength="180"') + formSelect(a, 'Availability update', 'availability', [['available', 'Available'], ['away', 'Away on selected date']], away ? 'away' : 'available') + field(a, 'Away date', 'awayDate', away ? d.awayDate : a.today(), 'min="' + a.today() + '"', 'date') + '</div><p class="field-hint">An approved away date blocks new bookings and check-in on that date. Existing checked-in visits can finish. OPD hours describe the profile and do not change appointment slot rules.</p>';
    const adminFields = request ? '' : '<h3 class="directory-form-heading">Practice and credentials</h3><div class="form-grid">' + formSelect(a, 'Hospital branch', 'facilityId', a.db.directory.facilities.filter(f => f.kind === 'internal').map(f => [f.id, f.name + ' · ' + f.city]), p.facilityId) + field(a, 'Qualification', 'qualification', p.qualification || '', 'maxlength="150"') + field(a, 'Registration council', 'registrationCouncil', p.registrationCouncil || '', 'maxlength="100"') + field(a, 'Registration number', 'registrationNumber', p.registrationNumber || '', 'maxlength="60" placeholder="Use DEMO-prefixed sample values"') + field(a, 'HPR ID', 'hprId', p.hprId || '', 'maxlength="60" placeholder="Not linked"') + field(a, 'NMR ID', 'nmrId', p.nmrId || '', 'maxlength="60" placeholder="Not linked"') + '</div>' + formSource(a, p);
    a.openModal(request ? 'Request a profile update' : 'Edit directory profile', d.name, '<form id="directory-provider-form" data-doctor="' + a.esc(id) + '" data-request="' + request + '" data-snapshot="' + a.esc(model().snapshot(a, id)) + '">' + a.errorBox + (request ? '<div class="directory-inline-note"><strong>Administration reviews your request</strong><p>Your current shared profile remains in place until the update is approved.</p></div>' : '') + fields + adminFields + '</form>', a.formFooter(request ? 'Send for admin review' : 'Save directory profile', 'directory-provider-form'), true);
  }

  function referralForm(a, id = '') {
    if (!isAdmin(a)) return a.toast('Referral records are maintained in Administration.', true);
    const r = a.db.directory.referrals.find(item => item.id === id) || {};
    a.openModal(id ? 'Edit referral provider' : 'Add referral provider', 'Fictional external provider · does not enter the hospital’s token queue', '<form id="directory-referral-form" data-id="' + a.esc(id) + '" data-revision="' + (id ? r.revision : '') + '">' + a.errorBox + '<div class="form-grid">' + field(a, 'Provider name', 'name', r.name || '', 'required maxlength="80"') + field(a, 'Specialty', 'specialty', r.specialty || '', 'required maxlength="80"') + formSelect(a, 'Referral facility', 'facilityId', a.db.directory.facilities.filter(f => f.kind === 'referral').map(f => [f.id, f.name + ' · ' + f.city]), r.facilityId) + field(a, 'Qualification', 'qualification', r.qualification || '', 'maxlength="150"') + field(a, 'Languages, separated by commas', 'languages', languages(r.languages), 'required maxlength="150"') + formSelect(a, 'Referral availability', 'acceptingReferrals', [['accepting', 'Accepting referrals'], ['confirm', 'Confirm with facility'], ['paused', 'Referrals paused']], r.acceptingReferrals || 'confirm') + field(a, 'Referral phone', 'phone', r.phone || '', 'maxlength="20"', 'tel') + field(a, 'Referral email', 'email', r.email || '', 'maxlength="100"', 'email') + '</div>' + formSource(a, r) + '</form>', a.formFooter('Save referral provider', 'directory-referral-form'), true);
  }

  function networkForm(a, id = '') {
    if (!isAdmin(a)) return a.toast('Network records are maintained in Administration.', true);
    const n = a.db.directory.networks.find(item => item.id === id) || {};
    a.openModal(id ? 'Edit network record' : 'Add network record', 'Sample participation information for one facility branch', '<form id="directory-network-form" data-id="' + a.esc(id) + '" data-revision="' + (id ? n.revision : '') + '">' + a.errorBox + '<div class="form-grid">' + formSelect(a, 'Facility / branch', 'facilityId', a.db.directory.facilities.map(f => [f.id, f.name + ' · ' + f.city]), n.facilityId) + field(a, 'Payer / scheme name', 'payer', n.payer || '', 'required maxlength="150" placeholder="e.g. Sample private insurer"') + formSelect(a, 'Route', 'route', [['private', 'Private / TPA'], ['scheme', 'Government scheme']], n.route || 'private') + field(a, 'Product / package', 'product', n.product || '', 'required maxlength="180"') + field(a, 'Services', 'services', n.services || '', 'required maxlength="250"') + field(a, 'Effective from', 'effectiveFrom', n.effectiveFrom || a.today(), 'required', 'date') + field(a, 'Effective to (optional)', 'effectiveTo', n.effectiveTo || '', '', 'date') + '</div>' + formSource(a, n, true) + '<p class="field-hint">Use fictional examples. This record describes a network relationship and does not approve an insurance case.</p></form>', a.formFooter('Save network record', 'directory-network-form'), true);
  }

  function fieldLabel(name) {
    return ({ phone: 'Phone', email: 'Email', languages: 'Languages', opdHours: 'OPD information', availability: 'Availability', awayDate: 'Away date' })[name] || name;
  }
  function displayValue(name, value) {
    if (name === 'availability') return value === 'away' ? 'Away on selected date' : 'Available';
    return Array.isArray(value) ? value.join(', ') : clean(value) || 'Not recorded';
  }

  function changeDetail(a, id) {
    const change = a.db.directory.changes.find(item => item.id === id);
    if (!change || (!isAdmin(a) && change.doctorId !== a.ui.clinician)) return a.toast('This update request is not available.', true);
    const d = a.doctor(change.doctorId), p = profile(a, change.doctorId), review = isAdmin(a) && change.status === 'pending';
    const current = { phone: d?.phone, email: d?.email, languages: p.languages, opdHours: p.opdHours, availability: d?.status === 'Away' && d.awayDate >= a.today() ? 'away' : 'available', awayDate: d?.awayDate || '' };
    const rows = Object.entries(change.changes).map(([name, value]) => '<tr><th scope="row">' + a.esc(fieldLabel(name)) + '</th><td>' + a.esc(displayValue(name, current[name])) + '</td><td>' + a.esc(displayValue(name, value)) + '</td></tr>').join('');
    a.openModal(review ? 'Review provider update' : 'Provider update request', (d?.name || change.doctorId) + ' · ' + change.id, '<div class="directory-status-row">' + tag(a, change.status) + '</div><div class="table-wrap directory-diff"><table class="data-table"><thead><tr><th>Field</th><th>Current shared value</th><th>Requested value</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + (review ? '<form id="directory-review-form" data-id="' + a.esc(id) + '">' + a.errorBox + a.field('<label for="dir-reviewNote">Review note</label>', '<textarea id="dir-reviewNote" name="reviewNote" rows="3" maxlength="500" placeholder="Optional when approving; required when declining"></textarea>', '', true) + '<p class="field-hint">Approval applies these fields to the shared provider. A request based on an older profile must be resubmitted.</p></form>' : '<p class="directory-footnote">' + a.esc(change.reviewNote || 'Waiting for an administrator to review this request.') + '</p>'), a.btn('Close', 'close-modal') + (review ? '<button class="button danger" type="submit" form="directory-review-form" name="decision" value="rejected">Decline request</button><button class="button primary" type="submit" form="directory-review-form" name="decision" value="approved">Approve changes</button>' : ''), true);
  }

  function review(a) {
    if (!isAdmin(a)) return a.toast('Run directory review from Administration.', true);
    const findings = model().checks(a);
    a.openModal('Directory review assistant', 'Simulated checks on the current fictional records', '<div class="directory-inline-note"><strong>' + findings.length + ' items to review</strong><p>Checks use the saved dates, missing fields and possible duplicates in this demo. Registry and payer services are not connected. Records are changed only after staff review.</p></div><div class="directory-findings">' + (findings.length ? findings.map(item => '<article><span class="stat-icon ' + (item.type === 'pending' ? 'blue' : 'amber') + '">' + a.icon(item.type === 'pending' ? 'edit' : 'info') + '</span><div><strong>' + a.esc(item.title) + '</strong><p>' + a.esc(item.detail) + '</p></div><button class="button secondary small" data-action="directory-finding" data-id="' + a.esc(item.entityId) + '" data-entity="' + a.esc(item.entityType) + '">Review</button></article>').join('') : '<p>No findings in the current sample records.</p>') + '</div>', a.btn('Done', 'close-modal', '', 'primary'), true);
  }

  function sources(a) {
    const rows = [
      ['ABDM HPR / HFR', 'Professional and facility registry references', 'https://nhpr.abdm.gov.in/nhpr/v4'],
      ['National Medical Register', 'Modern-medicine doctor registration lookup', 'https://nmr.nmc.org.in/search-doctor'],
      ['PM-JAY hospital search', 'Government-scheme empanelled hospital search', 'https://hem.nha.gov.in/search'],
      ['Dr NTR Vaidya Seva', 'Andhra Pradesh scheme reference portal', 'https://drntrvaidyaseva.ap.gov.in/'],
      ['HDFC ERGO network locator', 'Example insurer hospital network source', 'https://www.hdfcergo.com/locators/cashless-hospitals-networks'],
      ['Medi Assist network search', 'Example TPA hospital network source', 'https://www.mediassisttpa.in/network-hospital-search/']
    ];
    a.openModal('Directory sources', 'Reference links for a future hospital integration', '<div class="directory-inline-note"><strong>Demo records are maintained locally</strong><p>These official and payer sites are reference links. The fictional providers and facilities in CareDesk have not been matched to them.</p></div><div class="directory-source-links">' + rows.map(([title, description, href]) => '<a href="' + href + '" target="_blank" rel="noopener noreferrer"><span><strong>' + title + '</strong><span>' + description + '</span></span><span class="directory-tag">Not connected</span></a>').join('') + '</div>', a.btn('Done', 'close-modal', '', 'primary'), true);
  }

  function clearFilters(a) {
    a.ui.search = ''; const search = a.$('#global-search'); if (search) search.value = '';
    a.ui.directoryCity = a.ui.directorySpecialty = a.ui.directoryStatus = a.ui.directoryFacility = 'all';
  }
  function action(name, id, el, a) {
    if (!name.startsWith('directory-')) return false;
    if (name === 'directory-tab') { clearFilters(a); a.ui.directoryTab = id; a.render(); }
    else if (name === 'directory-clear') { clearFilters(a); a.render(); }
    else if (name === 'directory-provider') providerDetail(a, id);
    else if (name === 'directory-edit-provider') providerForm(a, id);
    else if (name === 'directory-request') providerForm(a, id, true);
    else if (name === 'directory-book') { if (a.workspace === 'front-office' && a.doctor(id)?.active !== false) { a.closeModal(); a.ui.date = a.today(); a.bookingModal('', false, '', id); } }
    else if (name === 'directory-referral') referralDetail(a, id);
    else if (name === 'directory-network') networkDetail(a, id);
    else if (name === 'directory-edit-referral') referralForm(a, id);
    else if (name === 'directory-add-referral') referralForm(a);
    else if (name === 'directory-edit-network') networkForm(a, id);
    else if (name === 'directory-add-network') networkForm(a);
    else if (name === 'directory-change') changeDetail(a, id);
    else if (name === 'directory-sources') sources(a);
    else if (name === 'directory-review') review(a);
    else if (name === 'directory-facility-networks') { a.closeModal(); clearFilters(a); a.ui.directoryTab = 'networks'; a.ui.directoryFacility = id; a.render(); }
    else if (name === 'directory-finding') { ({ provider: providerDetail, referral: referralForm, network: networkForm, change: changeDetail }[el.dataset.entity] || (() => {}))(a, id); }
    return true;
  }

  function input(event, a) {
    if (event.target.id !== 'directory-search') return false;
    const position = event.target.selectionStart;
    a.ui.search = event.target.value; const global = a.$('#global-search'); if (global) global.value = a.ui.search;
    a.render(); const search = a.$('#directory-search'); if (search) { search.focus(); search.setSelectionRange(position, position); }
    return true;
  }
  function change(event, a) {
    const key = { 'directory-city': 'directoryCity', 'directory-specialty': 'directorySpecialty', 'directory-status': 'directoryStatus', 'directory-facility': 'directoryFacility' }[event.target.id];
    if (!key) return false; a.ui[key] = event.target.value; a.render(); return true;
  }
  function submit(form, values, a) {
    if (!form.id.startsWith('directory-')) return false;
    const data = { ...values };
    if ('languages' in data) data.languages = textList(data.languages);
    try {
      let message = '';
      if (form.id === 'directory-provider-form') {
        if (form.dataset.request === 'true') { model().requestChange(a, form.dataset.doctor, data, form.dataset.snapshot); message = 'Update requested. Administration can review it in the shared directory.'; }
        else { model().saveProvider(a, form.dataset.doctor, data, form.dataset.snapshot); message = 'Shared directory profile updated.'; }
      } else if (form.id === 'directory-referral-form') { model().saveReferral(a, form.dataset.id, data, revision(form)); message = 'Referral provider saved.'; }
      else if (form.id === 'directory-network-form') { model().saveNetwork(a, form.dataset.id, data, revision(form)); message = 'Sample facility network record saved.'; }
      else if (form.id === 'directory-review-form') { model().reviewChange(a, form.dataset.id, data.decision, data.reviewNote); message = data.decision === 'approved' ? 'Update approved. All workspaces now use the updated provider record.' : 'Update request declined.'; }
      else return false;
      a.persist(); a.closeModal(); a.render(); a.toast(message);
    } catch (error) { a.formError(error.message || 'The directory record could not be saved.'); }
    return true;
  }
  window.CareDeskDirectory = { normalize, render, action, input, change, submit };
})();
