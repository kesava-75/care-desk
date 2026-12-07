(() => {
  'use strict';

  const ROLES = ['Front Office', 'Provider', 'Administrator'];
  const OWNED_ROUTES = ['admin-overview', 'team', 'departments', 'audit'];
  const state = { teamStatus: 'all', teamRole: 'all', departmentTab: 'departments', activityType: 'all', activityPeriod: 'all' };
  const roleColor = (role) => role === 'Administrator' ? 'purple' : role === 'Provider' ? 'teal' : 'blue';
  const clean = (value) => String(value ?? '').trim();
  const key = (value) => clean(value).toLowerCase();
  const staffList = (api) => Array.isArray(api.db.staff) ? api.db.staff : [];
  const query = (api) => key(api.ui.search);
  const enabled = (member) => member.active !== false;
  const EVENT_NAMES = {
    registration: 'Patient registration', appointment: 'Appointments', checkin: 'Check-in',
    payment: 'Billing', provider: 'Provider changes', team: 'Team changes',
    settings: 'Hospital settings', clinical: 'Clinical notes', consultation: 'Consultations'
  };
  const eventName = (type) => EVENT_NAMES[type] || (clean(type) ? clean(type).replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : 'Other activity');
  const eventIcon = (type) => ({ registration: 'users', appointment: 'calendar', checkin: 'checkCircle', payment: 'wallet', provider: 'stethoscope', team: 'users', settings: 'hospital', clinical: 'receipt', consultation: 'stethoscope' }[type] || 'clock');
  const safeDate = (value) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? null : date; };
  const eventTime = (event) => safeDate(event.at)?.getTime() || 0;

  function normalize(api) {
    const db = api.db;
    const now = new Date().toISOString();
    if (!db.settings || typeof db.settings !== 'object' || Array.isArray(db.settings)) db.settings = {};
    if (!clean(db.settings.hospitalName)) db.settings.hospitalName = 'Meadow Hospital';
    if (!Array.isArray(db.staff)) {
      db.staff = [
        { id: 'S1001', name: 'Anita Rao', role: 'Front Office', active: true, providerId: null, createdAt: now },
        { id: 'S1002', name: 'Meera Shah', role: 'Administrator', active: true, providerId: null, createdAt: now },
        { id: 'S1003', name: 'Ravi Kumar', role: 'Front Office', active: true, providerId: null, createdAt: now },
        ...db.doctors.map((doctor, index) => ({ id: 'S' + (1004 + index), name: doctor.name, role: 'Provider', active: doctor.active !== false, providerId: doctor.id, createdAt: now }))
      ];
    }
    let next = Math.max(1000, ...db.staff.map((member) => Number(String(member.id || '').replace(/\D/g, '')) || 0)) + 1;
    db.staff.forEach((member) => {
      if (!member.id) member.id = 'S' + next++;
      if (member.active === undefined) member.active = true;
      if (!member.role) member.role = 'Front Office';
      if (member.providerId === undefined) member.providerId = null;
      if (!member.createdAt) member.createdAt = now;
    });
  }

  function heading(api, title, subtitle, actions = '') {
    return '<section class="page-heading"><div><div class="eyebrow">ADMINISTRATION</div><h1 class="page-title">' + api.esc(title) + '</h1><p class="subtitle">' + api.esc(subtitle) + '</p></div><div class="heading-actions">' + actions + '</div></section>';
  }

  function footer(api, label, form) {
    return api.btn('Cancel', 'admin-close') + '<button type="submit" class="button primary" form="' + form + '">' + api.esc(label) + '</button>';
  }

  function inputField(api, label, name, value = '', attrs = '', full = false) {
    return api.field('<label for="admin-' + name + '">' + label + '</label>', '<input id="admin-' + name + '" name="' + name + '" type="text" value="' + api.esc(value) + '" ' + attrs + '>', '', full);
  }

  const errorBox = '<div id="admin-form-message" class="form-message error" hidden role="alert"></div>';

  function formError(api, message) {
    const el = api.$('#admin-form-message');
    if (el) {
      el.textContent = message;
      el.hidden = false;
      el.scrollIntoView({ block: 'nearest' });
    } else api.formError(message);
  }

  function clearSearch(api) {
    api.ui.search = '';
    const search = api.$('#global-search');
    if (search) search.value = '';
  }

  function groupsFor(api, property) {
    const map = new Map();
    api.db.doctors.forEach((doctor) => {
      const name = clean(doctor[property]) || (property === 'room' ? 'Unassigned' : 'Unassigned specialty');
      const groupKey = key(name);
      if (!map.has(groupKey)) map.set(groupKey, { key: groupKey, name, providers: [] });
      map.get(groupKey).providers.push(doctor);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }

  function eventRows(api, events, compact = false) {
    if (!events.length) return api.empty('No activity to show', 'New registrations, visits and administration changes will appear here.');
    return '<div class="admin-event-list' + (compact ? ' compact' : '') + '">' + events.map((event) => {
      const date = safeDate(event.at);
      const day = date ? api.dateLabel(api.localDate(date), { day: 'numeric', month: 'short' }) : 'Date unavailable';
      const time = date ? date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '';
      return '<article class="admin-event"><span class="admin-event-icon">' + api.icon(eventIcon(event.type)) + '</span><div class="admin-event-copy"><p>' + api.esc(event.message || 'Demo activity') + '</p><span>' + api.esc(eventName(event.type)) + (compact && date ? ' · ' + api.esc(api.ago(event.at)) : '') + '</span></div>' + (!compact ? '<time class="admin-event-time"' + (date ? ' datetime="' + api.esc(date.toISOString()) + '"' : '') + '><strong>' + api.esc(time) + '</strong><span>' + api.esc(day) + '</span></time>' : '') + '</article>';
    }).join('') + '</div>';
  }

  function overview(api) {
    const db = api.db, day = api.today();
    const providers = db.doctors.filter(enabled), staff = staffList(api).filter(enabled);
    const visits = db.visits.filter((visit) => visit.date === day && api.active(visit));
    const payments = db.invoices.flatMap((invoice) => invoice.payments || []).filter((payment) => {
      const date = safeDate(payment.at);
      return date && api.localDate(date) === day;
    });
    const collected = payments.reduce((sum, payment) => sum + payment.amount, 0);
    const outstanding = db.invoices.reduce((sum, invoice) => sum + api.invBalance(invoice), 0);
    const needReschedule = db.visits.filter((visit) => visit.date === day && visit.status === 'scheduled' && !api.canBook(api.doctor(visit.doctorId), day));
    const waiting = visits.filter((visit) => ['waiting', 'called'].includes(visit.status)).length;
    const inConsultation = visits.filter((visit) => visit.status === 'in-consultation').length;
    const departments = groupsFor(api, 'specialty').filter((group) => group.providers.some(enabled));
    const latest = db.activity.slice().sort((a, b) => eventTime(b) - eventTime(a)).slice(0, 5);
    const available = providers.filter((provider) => api.providerState(provider) === 'available').length;
    const busyProviders = providers.filter((provider) => api.providerState(provider) === 'in-consultation').length;
    const away = providers.filter((provider) => api.providerAway(provider)).length;
    const roomCount = groupsFor(api, 'room').filter((group) => group.providers.some(enabled)).length;
    return heading(api, 'Hospital overview', 'A shared view of your team, capacity and daily operations.', api.btn('Hospital settings', 'admin-settings', '', 'secondary', 'hospital') + api.btn('Add team member', 'admin-add-member', '', 'primary', 'plus')) +
      '<section class="admin-hospital-banner"><div class="admin-hospital-emblem">' + api.icon('hospital') + '</div><div><span class="admin-banner-kicker">YOUR HOSPITAL</span><h2>' + api.esc(db.settings.hospitalName) + '</h2><p>' + api.esc(api.dateLabel(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '</p></div><div class="admin-banner-summary"><span><strong>' + providers.length + '</strong> active providers</span><span><strong>' + roomCount + '</strong> consultation rooms</span></div></section>' +
      '<div class="stats-grid admin-stats">' +
      api.statCard('Visits today', visits.length, inConsultation + ' in consultation · ' + waiting + ' waiting', 'calendar', 'blue') +
      api.statCard('Active team', staff.length, 'Across front office, providers and admin', 'users', 'purple') +
      api.statCard('Collected today', api.money(collected), payments.length + ' recorded payments', 'wallet', 'teal') +
      api.statCard('Outstanding', api.money(outstanding), 'Remaining balance across all invoices', 'receipt', 'amber') + '</div>' +
      '<div class="admin-layout"><div class="admin-column"><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Today’s coverage</h2><p class="panel-subtitle">Provider availability across the hospital</p></div>' + api.btn('Manage providers', 'admin-open', 'providers', 'ghost small') + '</div><div class="admin-coverage-summary"><span><i class="admin-dot teal"></i><strong>' + available + '</strong> Available</span><span><i class="admin-dot blue"></i><strong>' + busyProviders + '</strong> In consultation</span><span><i class="admin-dot amber"></i><strong>' + away + '</strong> Away today</span></div><div class="admin-coverage-list">' +
      (departments.length ? departments.map((group) => {
        const members = group.providers.filter(enabled), ready = members.filter((provider) => api.canBook(provider, day)).length;
        return '<div class="admin-coverage-row"><div><strong>' + api.esc(group.name) + '</strong><span>' + members.length + ' active ' + (members.length === 1 ? 'provider' : 'providers') + '</span></div><div class="admin-coverage-bar"><span style="width:' + Math.round(ready / members.length * 100) + '%"></span></div><span class="admin-coverage-count">' + ready + ' on duty</span></div>';
      }).join('') : '<p class="admin-empty-copy">Add an active provider to set up your first department.</p>') + '</div>' +
      (needReschedule.length ? '<div class="admin-attention"><span>' + api.icon('calendar') + '</span><div><strong>' + needReschedule.length + ' ' + (needReschedule.length === 1 ? 'appointment needs' : 'appointments need') + ' review</strong><p>Today’s assigned provider is away or inactive. Review the appointments before check-in.</p></div>' + api.btn('Review', 'admin-open', 'appointments', 'secondary small') + '</div>' : '<div class="admin-coverage-note">' + api.icon('checkCircle') + '<span>Today’s scheduled visits have active providers who are not marked away.</span></div>') + '</section>' +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Manage the hospital</h2><p class="panel-subtitle">Keep your operational setup in one place</p></div></div><div class="admin-shortcuts">' +
      [['providers', 'stethoscope', 'Provider roster', 'Specialties, fees and availability'], ['team', 'users', 'Team directory', 'Staff roles and provider associations'], ['departments', 'hospital', 'Departments & rooms', 'See consultation room assignments'], ['reports', 'chart', 'Daily summary', 'Review visits and collections']].map(([route, icon, title, subtitle]) => '<button class="admin-shortcut" data-action="admin-open" data-id="' + route + '"><span class="admin-shortcut-icon">' + api.icon(icon) + '</span><span><strong>' + title + '</strong><span>' + subtitle + '</span></span></button>').join('') + '</div></section></div>' +
      '<div class="admin-column"><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Recent activity</h2><p class="panel-subtitle">The latest actions in this demo</p></div>' + api.btn('View all', 'admin-open', 'audit', 'ghost small') + '</div>' + eventRows(api, latest, true) + '</section><section class="panel admin-roster-panel"><div class="panel-header"><div><h2 class="panel-title">Team at a glance</h2><p class="panel-subtitle">Active members in the demo directory</p></div></div><div class="admin-role-summary">' +
      ROLES.map((role) => '<div><span class="admin-role-label ' + roleColor(role) + '">' + api.icon(role === 'Provider' ? 'stethoscope' : 'users') + '</span><span>' + role + '</span><strong>' + staff.filter((member) => member.role === role).length + '</strong></div>').join('') + '</div><div class="admin-panel-note">Directory roles describe the prototype workflows. They do not create sign-in accounts.</div></section></div></div>';
  }

  function memberMatches(api, member) {
    const linked = member.providerId ? api.doctor(member.providerId) : null;
    return !query(api) || [member.name, member.id, member.role, linked?.name || '', linked?.specialty || ''].some((value) => key(value).includes(query(api)));
  }

  function team(api) {
    const members = staffList(api);
    const list = members.filter((member) => memberMatches(api, member) && (state.teamStatus === 'all' || (state.teamStatus === 'active' ? enabled(member) : !enabled(member))) && (state.teamRole === 'all' || member.role === state.teamRole)).sort((a, b) => Number(enabled(b)) - Number(enabled(a)) || clean(a.name).localeCompare(clean(b.name)));
    const chips = [['all', 'All members'], ['active', 'Active'], ['inactive', 'Inactive']].map(([id, title]) => '<button class="chip ' + (state.teamStatus === id ? 'active' : '') + '" data-action="admin-team-filter" data-id="' + id + '">' + title + '</button>').join('');
    return heading(api, 'Team directory', 'Organize staff roles and their provider associations.', api.btn('Add team member', 'admin-add-member', '', 'primary', 'plus')) +
      '<div class="admin-demo-note">' + api.icon('info') + '<p><strong>Demo staff directory.</strong> These records do not create login accounts, change access permissions or send invitations.</p></div>' +
      '<div class="stats-grid admin-stats">' + ROLES.map((role) => api.statCard(role, members.filter((member) => member.role === role && enabled(member)).length, 'Active directory members', role === 'Provider' ? 'stethoscope' : 'users', roleColor(role))).join('') + api.statCard('Inactive members', members.filter((member) => !enabled(member)).length, 'Retained in the directory', 'clock', 'amber') + '</div>' +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Hospital team <span class="badge">' + list.length + '</span></h2><p class="panel-subtitle">Search names, roles or linked providers in the top bar.</p></div></div><div class="toolbar admin-filter-toolbar"><div class="filter-chips">' + chips + '</div><label class="sr-only" for="admin-role-filter">Filter team by role</label><select class="select" id="admin-role-filter"><option value="all">All roles</option>' + ROLES.map((role) => '<option value="' + role + '"' + (state.teamRole === role ? ' selected' : '') + '>' + role + '</option>').join('') + '</select></div>' +
      (list.length ? '<div class="table-wrap"><table class="data-table admin-team-table"><thead><tr><th>Team member</th><th>Role</th><th>Linked provider</th><th>Status</th><th class="text-right">Action</th></tr></thead><tbody>' + list.map((member) => {
        const provider = member.providerId ? api.doctor(member.providerId) : null;
        const linked = member.role === 'Provider' ? (provider ? '<button class="text-button" data-action="admin-edit-provider" data-id="' + api.esc(provider.id) + '">' + api.esc(provider.name) + '</button><span class="secondary-text">' + api.esc(provider.specialty) + (provider.active === false ? ' · Inactive provider' : '') + '</span>' : '<span class="admin-unlinked">Provider not linked</span>') : '<span class="muted">—</span>';
        return '<tr><td><div class="patient-cell">' + api.avatar({ name: member.name || 'Team member' }, roleColor(member.role)) + '<div><span class="primary-text">' + api.esc(member.name || 'Unnamed team member') + '</span><span class="secondary-text">' + api.esc(member.id) + '</span></div></div></td><td><span class="admin-role-pill ' + roleColor(member.role) + '">' + api.esc(member.role) + '</span></td><td>' + linked + '</td><td><span class="status ' + (enabled(member) ? 'completed' : 'inactive') + '">' + (enabled(member) ? 'Active' : 'Inactive') + '</span></td><td class="text-right">' + api.btn('Edit member', 'admin-edit-member', member.id, 'secondary small', 'edit') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : api.empty('No matching team members', 'Try a different name, role or status.', api.btn('Clear filters', 'admin-clear-team', '', 'secondary'))) + '</section>' +
      '<p class="admin-page-note">Staff status and provider availability are managed separately. Editing a team record does not change a provider’s appointments or fees.</p>';
  }

  function departments(api) {
    const db = api.db, q = query(api), current = db.doctors.filter(enabled);
    const departments = groupsFor(api, 'specialty'), rooms = groupsFor(api, 'room');
    const visibleDepartments = departments.filter((group) => !q || [group.name, ...group.providers.flatMap((provider) => [provider.name, provider.room])].some((value) => key(value).includes(q)));
    const visibleRooms = rooms.filter((group) => !q || [group.name, ...group.providers.flatMap((provider) => [provider.name, provider.specialty])].some((value) => key(value).includes(q)));
    const activeDepartments = departments.filter((group) => group.providers.some(enabled)).length;
    const activeRooms = rooms.filter((group) => group.providers.some(enabled)).length;
    const occupiedRooms = new Set(db.visits.filter((visit) => visit.date === api.today() && visit.status === 'in-consultation').map((visit) => key(api.doctor(visit.doctorId)?.room))).size;
    const cards = state.departmentTab === 'departments' ? (visibleDepartments.length ? '<div class="admin-department-grid">' + visibleDepartments.map((group) => {
      const activeProviders = group.providers.filter(enabled);
      const assignedRooms = [...new Set(group.providers.map((provider) => clean(provider.room)).filter(Boolean))];
      return '<section class="panel admin-department-card"><div class="admin-department-header"><span class="admin-department-icon">' + api.icon('stethoscope') + '</span><div><h2>' + api.esc(group.name) + '</h2><p>' + activeProviders.length + ' active ' + (activeProviders.length === 1 ? 'provider' : 'providers') + ' · ' + assignedRooms.length + ' ' + (assignedRooms.length === 1 ? 'room' : 'rooms') + '</p></div></div><div class="admin-department-members">' + group.providers.map((provider) => '<div class="admin-department-member"><div><strong>' + api.esc(provider.name) + '</strong><span>Room ' + api.esc(provider.room) + ' · ' + api.money(provider.fee) + '</span></div>' + api.status(api.providerState(provider)) + '<button class="icon-button" data-action="admin-edit-provider" data-id="' + api.esc(provider.id) + '" aria-label="Edit ' + api.esc(provider.name) + '">' + api.icon('edit') + '</button></div>').join('') + '</div></section>';
    }).join('') + '</div>' : api.empty('No matching departments', 'Search by specialty, provider or room.', api.btn('Clear search', 'admin-clear-search', '', 'secondary'))) :
      (visibleRooms.length ? '<div class="admin-room-grid">' + visibleRooms.map((room) => {
        const assigned = room.providers.filter(enabled), providerIds = room.providers.map((provider) => provider.id);
        const inRoom = db.visits.filter((visit) => visit.date === api.today() && visit.status === 'in-consultation' && providerIds.includes(visit.doctorId)).length;
        return '<section class="panel admin-room-card"><div class="admin-room-header"><span class="admin-room-symbol">' + api.icon('hospital') + '</span>' + (inRoom ? '<span class="status in-consultation">In consultation</span>' : '<span class="status ' + (assigned.length ? 'available' : 'inactive') + '">' + (assigned.length ? 'No active consultation' : 'No active providers') + '</span>') + '</div><h2>Room ' + api.esc(room.name) + '</h2><p>' + assigned.length + ' active ' + (assigned.length === 1 ? 'provider assigned' : 'providers assigned') + '</p><div class="admin-room-providers">' + room.providers.map((provider) => '<button data-action="admin-edit-provider" data-id="' + api.esc(provider.id) + '">' + api.avatar(provider, provider.color || 'teal', 'small') + '<span><strong>' + api.esc(provider.name) + '</strong><span>' + api.esc(provider.specialty) + (provider.active === false ? ' · Inactive' : '') + '</span></span>' + api.icon('edit') + '</button>').join('') + '</div>' + (assigned.length > 1 ? '<div class="admin-shared-room">Shared room · coordinate provider schedules</div>' : '') + '</section>';
      }).join('') + '</div>' : api.empty('No matching rooms', 'Search by room, specialty or provider.', api.btn('Clear search', 'admin-clear-search', '', 'secondary')));
    return heading(api, 'Departments & rooms', 'See how your provider roster maps to consultation rooms.', api.btn('Manage providers', 'admin-open', 'providers', 'primary', 'stethoscope')) +
      '<div class="stats-grid admin-stats">' + api.statCard('Departments', activeDepartments, 'Specialties with active providers', 'stethoscope', 'teal') + api.statCard('Consultation rooms', activeRooms, 'Rooms with active providers', 'hospital', 'blue') + api.statCard('Rooms in use', occupiedRooms, 'Consultations in progress today', 'clock', 'amber') + api.statCard('Active providers', current.length, 'Across all departments', 'users', 'purple') + '</div>' +
      '<div class="admin-section-toolbar"><div class="filter-chips">' + [['departments', 'By department'], ['rooms', 'By room']].map(([id, title]) => '<button class="chip ' + (state.departmentTab === id ? 'active' : '') + '" data-action="admin-department-tab" data-id="' + id + '">' + title + '</button>').join('') + '</div><span class="secondary-text">Search specialties, rooms or providers in the top bar.</span></div>' + cards +
      '<div class="admin-demo-note admin-bottom-note">' + api.icon('info') + '<p>Departments and rooms come from provider records. Use <strong>Edit provider</strong> to change a specialty, room or consultation fee.</p></div>';
  }

  function audit(api) {
    const q = query(api), items = api.db.activity.slice().sort((a, b) => eventTime(b) - eventTime(a));
    const types = [...new Set(items.map((event) => event.type || ''))].sort((a, b) => eventName(a).localeCompare(eventName(b)));
    const list = items.filter((event) => {
      const date = safeDate(event.at);
      return (!q || key(event.message).includes(q) || key(eventName(event.type)).includes(q)) && (state.activityType === 'all' || event.type === state.activityType) && (state.activityPeriod === 'all' || (date && api.localDate(date) === api.today()));
    });
    return heading(api, 'Activity log', 'Review recent patient, provider and administration actions.') +
      '<div class="admin-demo-note">' + api.icon('clock') + '<p><strong>Demo activity history.</strong> This is a record of recent actions in this browser. Entries are not a verified security audit trail.</p></div>' +
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Recent activity <span class="badge">' + list.length + '</span></h2><p class="panel-subtitle">Search event descriptions in the top bar.</p></div><span class="secondary-text">' + items.length + ' retained events</span></div><div class="toolbar admin-filter-toolbar"><label class="sr-only" for="admin-activity-type">Activity type</label><select class="select" id="admin-activity-type"><option value="all">All activity types</option>' + types.map((type) => '<option value="' + api.esc(type) + '"' + (state.activityType === type ? ' selected' : '') + '>' + api.esc(eventName(type)) + '</option>').join('') + '</select><label class="sr-only" for="admin-activity-period">Activity period</label><select class="select" id="admin-activity-period"><option value="all"' + (state.activityPeriod === 'all' ? ' selected' : '') + '>All retained dates</option><option value="today"' + (state.activityPeriod === 'today' ? ' selected' : '') + '>Today</option></select>' + api.btn('Clear filters', 'admin-clear-activity', '', 'ghost small') + '</div>' +
      (list.length ? eventRows(api, list) : api.empty('No matching activity', 'Try another search, date or activity type.', api.btn('Clear filters', 'admin-clear-activity', '', 'secondary'))) + '</section>';
  }

  function memberModal(api, id = '') {
    const member = id ? staffList(api).find((item) => item.id === id) : null;
    if (id && !member) { api.toast('This team record is no longer available.', true); return; }
    const role = member?.role || 'Front Office', linked = member?.providerId || '';
    const options = api.db.doctors.slice().sort((a, b) => a.name.localeCompare(b.name)).map((provider) => '<option value="' + api.esc(provider.id) + '"' + (provider.id === linked ? ' selected' : '') + '>' + api.esc(provider.name) + ' · ' + api.esc(provider.specialty) + (provider.active === false ? ' (inactive)' : '') + '</option>').join('');
    api.openModal(member ? 'Edit team member' : 'Add a team member', member ? member.name + ' · ' + member.id : 'Create a record in the hospital’s demo staff directory.',
      '<form id="admin-team-form" data-member="' + api.esc(id) + '">' + errorBox + '<div class="form-grid">' +
      inputField(api, 'Full name <span class="required">*</span>', 'member-name', member?.name || '', 'required minlength="2" maxlength="70" autocomplete="off" placeholder="e.g. Anita Rao"', true) +
      api.field('<label for="admin-member-role">Role <span class="required">*</span></label>', '<select id="admin-member-role" name="role" required>' + ROLES.map((value) => '<option value="' + value + '"' + (value === role ? ' selected' : '') + '>' + value + '</option>').join('') + '</select>', 'Choose the workflow this person belongs to.', true) +
      '<div class="field full" id="admin-provider-field"' + (role !== 'Provider' ? ' hidden' : '') + '><label for="admin-member-provider">Linked provider <span class="required">*</span></label><select id="admin-member-provider" name="providerId"' + (role === 'Provider' ? ' required' : ' disabled') + '><option value="">Select a provider</option>' + options + '</select><span class="field-hint">Connect this staff member to an existing provider record. Provider availability and fees remain separate.</span>' + (!options ? '<span class="field-hint">Add a provider in the Provider roster before creating a provider team member.</span>' : '') + '</div></div>' +
      '<label class="checkbox-row admin-member-active"><input type="checkbox" name="active"' + (!member || enabled(member) ? ' checked' : '') + '> Active member in the staff directory</label>' +
      '<div class="admin-modal-note">' + api.icon('info') + '<p>Directory records are for this demo. Saving does not create a login, grant access or send an invitation.</p></div></form>',
      footer(api, member ? 'Save changes' : 'Add team member', 'admin-team-form'));
  }

  function settingsModal(api) {
    api.openModal('Hospital settings', 'Update the name shown in this demo workspace.',
      '<form id="admin-settings-form">' + errorBox + inputField(api, 'Hospital display name <span class="required">*</span>', 'hospital-name', api.db.settings.hospitalName, 'required minlength="2" maxlength="70" autocomplete="off"', true) +
      '<p class="admin-page-note">This changes the display name. Your patient, provider and billing records remain linked to the same demo workspace.</p></form>',
      footer(api, 'Save hospital name', 'admin-settings-form'));
  }

  function render(route, api) {
    if (!OWNED_ROUTES.includes(route)) return '';
    return ({ 'admin-overview': overview, team, departments, audit }[route])(api);
  }

  function action(actionName, id, element, api) {
    if (!actionName.startsWith('admin-')) return false;
    if (actionName === 'admin-open') {
      const allowed = [...OWNED_ROUTES, 'providers', 'reports', 'appointments'];
      if (allowed.includes(id)) { api.closeModal(); clearSearch(api); api.navigate(id); }
    } else if (actionName === 'admin-add-member') memberModal(api);
    else if (actionName === 'admin-edit-member') memberModal(api, id);
    else if (actionName === 'admin-edit-provider') {
      if (api.doctor(id)) api.providerModal(id);
      else api.toast('This provider record is no longer available.', true);
    } else if (actionName === 'admin-settings') settingsModal(api);
    else if (actionName === 'admin-close') api.closeModal();
    else if (actionName === 'admin-team-filter' && ['all', 'active', 'inactive'].includes(id)) { state.teamStatus = id; api.render(); }
    else if (actionName === 'admin-department-tab' && ['departments', 'rooms'].includes(id)) { state.departmentTab = id; api.render(); }
    else if (actionName === 'admin-clear-team') { state.teamStatus = 'all'; state.teamRole = 'all'; clearSearch(api); api.render(); }
    else if (actionName === 'admin-clear-activity') { state.activityPeriod = 'all'; state.activityType = 'all'; clearSearch(api); api.render(); }
    else if (actionName === 'admin-clear-search') { clearSearch(api); api.render(); }
    else return false;
    return true;
  }

  function change(event, api) {
    const target = event.target;
    if (target.id === 'admin-role-filter') { state.teamRole = target.value; api.render(); }
    else if (target.id === 'admin-activity-type') { state.activityType = target.value; api.render(); }
    else if (target.id === 'admin-activity-period') { state.activityPeriod = target.value; api.render(); }
    else if (target.id === 'admin-member-role') {
      const isProvider = target.value === 'Provider', container = api.$('#admin-provider-field'), select = api.$('#admin-member-provider');
      if (container) container.hidden = !isProvider;
      if (select) { select.required = isProvider; select.disabled = !isProvider; }
    } else return false;
    return true;
  }

  function input(event, api) {
    if (!event.target.closest('#admin-team-form, #admin-settings-form')) return false;
    const error = api.$('#admin-form-message');
    if (error) error.hidden = true;
    return true;
  }

  function submit(form, data, api) {
    if (form.id === 'admin-team-form') {
      const name = clean(data['member-name']), role = clean(data.role), providerId = role === 'Provider' ? clean(data.providerId) : null;
      const id = form.dataset.member || '', member = id ? staffList(api).find((item) => item.id === id) : null;
      const isActive = !!data.active;
      if (id && !member) { formError(api, 'This record has changed. Close the form and open it again.'); return true; }
      if (name.length < 2 || name.length > 70) { formError(api, 'Enter a full name between 2 and 70 characters.'); return true; }
      if (!ROLES.includes(role)) { formError(api, 'Choose a role from the list.'); return true; }
      if (role === 'Provider' && !api.doctor(providerId)) { formError(api, 'Link this member to an existing provider.'); return true; }
      if (role === 'Provider' && isActive && staffList(api).some((item) => item.id !== id && item.role === 'Provider' && item.providerId === providerId && enabled(item))) {
        formError(api, 'This provider already has an active team record. Edit that member or choose another provider.'); return true;
      }
      if (staffList(api).some((item) => item.id !== id && key(item.name) === key(name) && item.role === role && (item.providerId || null) === providerId)) {
        formError(api, 'A team member with this name and role already exists. Edit the existing record.'); return true;
      }
      const now = new Date().toISOString();
      const record = member || { id: 'S' + (Math.max(1000, ...staffList(api).map((item) => Number(String(item.id).replace(/\D/g, '')) || 0)) + 1), createdAt: now };
      Object.assign(record, { name, role, providerId, active: isActive, updatedAt: now });
      if (!member) api.db.staff.push(record);
      api.log(name + ' · team member ' + (member ? 'updated' : 'added') + ' · ' + role + (isActive ? '' : ' · inactive'), 'team');
      api.persist(); api.closeModal(); api.render(); api.toast(member ? 'Team member updated.' : 'Team member added to the demo directory.');
      return true;
    }
    if (form.id === 'admin-settings-form') {
      const name = clean(data['hospital-name']);
      if (name.length < 2 || name.length > 70) { formError(api, 'Enter a hospital name between 2 and 70 characters.'); return true; }
      const prior = api.db.settings.hospitalName;
      api.db.settings.hospitalName = name;
      if (prior !== name) api.log('Hospital display name changed from ' + prior + ' to ' + name, 'settings');
      api.persist(); api.closeModal(); api.render(); api.toast('Hospital display name saved.');
      return true;
    }
    return false;
  }

  window.CareDeskAdmin = { normalize, render, action, change, input, submit };
})();
