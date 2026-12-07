(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const localDate = (d = new Date()) => window.CareDeskOps.serviceDate(d);
  const today = () => localDate();
  const dateLabel = (s, options = {weekday:'short',day:'numeric',month:'short'}) => new Date(s + 'T12:00:00').toLocaleDateString('en-IN',options);
  const money = (n) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n || 0);
  const timeLabel = (t) => { if(!t) return '—'; const [h,m] = t.split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2,'0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const ago = (iso) => {const n = Math.max(0,Math.round((Date.now() - new Date(iso))/60000));return n < 1 ? 'Just now' : n < 60 ? n + ' min ago' : n < 1440 ? Math.floor(n/60) + ' hr ago' : Math.floor(n/1440) + ' days ago';};
  const initials = (name) => name.replace(/^Dr\.\s*/,'').split(' ').filter(Boolean).slice(0,2).map(x => x[0]).join('');
  const paths = {
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-13 4h3m3 0h2m-8 3h3"/>',
    queue:'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    wallet:'<path d="M20 8V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h16v12H5a3 3 0 0 1-3-3V6m19 7h-5v4h5"/>',
    chart:'<path d="M4 3v18h17M8 16v-4m5 4V8m5 8V5"/>',
    search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    hospital:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-5h6v5m-3-15v6m-3-3h6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    checkCircle:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    chevron:'<path d="m9 5 7 7-7 7"/>',
    left:'<path d="m15 5-7 7 7 7"/>',
    reset:'<path d="M3 11a9 9 0 1 1 2.7 7M3 4v7h7"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-1.2.6-1.7 1.2-1.7 2.7m0 3h.01"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    receipt:'<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 7h6M9 11h6m-6 4h3"/>',
    stethoscope:'<path d="M6 3v3m8-3v3M4 4v5a6 6 0 0 0 12 0V4M10 15v2a4 4 0 0 0 8 0v-3"/><circle cx="18" cy="11" r="3"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    share:'<path d="M12 16V3m-4 4 4-4 4 4M7 11H4v10h16V11h-3"/>',
    copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    edit:'<path d="m16 3 5 5-12 12-6 1 1-6zM13 6l5 5"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v7m0-10h.01"/>',
    sparkle:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
    print:'<path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11h1"/>'
  };
  const icon = (name) => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.grid) + '</svg>';
  const storageKey = 'caredesk-front-office-demo-v1';
  let db, storageOkay = true, recovered = false;
  try {const raw = localStorage.getItem(storageKey); db = raw ? JSON.parse(raw) : window.CareDeskSeed(); if(db.version !== 1 || !['patients','doctors','visits','invoices','activity'].every(k => Array.isArray(db[k]))) throw Error('Invalid demo');}
  catch {db = window.CareDeskSeed(); recovered = true;}
  const workspaceKey = document.body.dataset.workspace || 'front-office';
  const workspaces = {
    'front-office': {label:'Front Office',caption:'Reception & insurance services',initials:'FO',color:'teal',home:'overview',icon:'hospital',description:'Register patients, manage tokens and coordinate insurance documentation.',items:[['overview','grid','Overview'],['patients','users','Patients'],['directory','stethoscope','Provider directory'],['appointments','calendar','Appointments'],['queue','queue','Token operations'],['insurance','receipt','Insurance Desk'],['billing','wallet','Billing'],['reports','chart','Daily summary']]},
    provider: {label:'Provider Portal',caption:'Clinical workspace',initials:'PR',color:'blue',home:'my-day',icon:'stethoscope',description:'Manage your queue, document consultations and respond to insurance tasks.',items:[['my-day','grid','My day'],['directory','users','Provider directory'],['my-patients','users','My patients'],['consultations','stethoscope','Consultations'],['documentation','receipt','Documentation tasks']]},
    admin: {label:'Administration',caption:'Hospital operations',initials:'AD',color:'purple',home:'admin-overview',icon:'chart',description:'Manage the shared provider directory, queue preferences and demo payer profiles.',items:[['admin-overview','grid','Overview'],['directory','users','Provider directory'],['providers','stethoscope','Roster & fees'],['team','users','Staff directory'],['departments','hospital','Departments & rooms'],['ap-settings','hospital','AP workflow settings'],['reports','chart','Daily summary'],['audit','clock','Activity']]}
  };
  const workspace = workspaces[workspaceKey] || workspaces['front-office'];
  const routes = workspace.items.map(x=>x[0]);
  const modules = [window.CareDeskOps,window.CareDeskProvider,window.CareDeskAdmin,window.CareDeskTokens,window.CareDeskInsurance,window.CareDeskDirectoryData,window.CareDeskDirectory].filter(Boolean);
  const workspaceModule = workspaceKey==='provider'?window.CareDeskProvider:workspaceKey==='admin'?window.CareDeskAdmin:null;
  const workspaceModules = [window.CareDeskDirectory,...(workspaceKey==='front-office'?[window.CareDeskTokens,window.CareDeskInsurance]:workspaceKey==='provider'?[workspaceModule,window.CareDeskTokens]:[workspaceModule])].filter(Boolean);
  function dispatch(method,...args) {for(const module of workspaceModules){const result=module[method]?.(...args);if(result)return result;}return null;}
  const incomingDoctor = new URLSearchParams(location.search).get('doctor');
  let ui = {route:workspace.home,date:today(),search:'',tab:'all',doctor:incomingDoctor||'all',clinician:incomingDoctor||db.doctors.find(d=>d.active!==false)?.id||db.doctors[0]?.id,billing:'all',providers:'all'};
  let previousFocus = null, pendingUndo = null;
  const patient = (id) => db.patients.find(p => p.id === id);
  const doctor = (id) => db.doctors.find(d => d.id === id);
  const visit = (id) => db.visits.find(v => v.id === id);
  const invoice = (id) => db.invoices.find(i => i.id === id);
  const invTotal = (i) => Math.max(0,i.items.reduce((s,l) => s + l.quantity * l.unitPrice,0) - i.discount);
  const invBalance = (i) => Math.max(0,invTotal(i) - i.paid);
  const invStatus = (i) => invBalance(i) === 0 ? 'paid' : i.paid > 0 ? 'partial' : 'unpaid';
  const active = (v) => !['cancelled','no-show'].includes(v.status);
  function normalizeProviderData() {
    db.doctors.forEach(d => {if(d.active === undefined)d.active=true;if(d.status==='Away'&&!d.awayDate)d.awayDate=today();});
    db.visits.forEach(v => {if(v.consultationFee === undefined){const d=doctor(v.doctorId);if(d)v.consultationFee=d.fee;}});
  }
  normalizeProviderData();
  const providerAway = (d,date=today()) => d.status==='Away' && d.awayDate===date;
  const canBook = (d,date=today()) => !!d && d.active!==false && !providerAway(d,date);
  const providerState = (d) => d.active===false ? 'inactive' : providerAway(d) ? 'away' : db.visits.some(v=>v.doctorId===d.id&&v.date===today()&&v.status==='in-consultation') ? 'in-consultation' : 'available';
  const labels = {'scheduled':'Scheduled','waiting':'Waiting','called':'Called','absent':'Temporarily absent','in-consultation':'In consultation','completed':'Completed','cancelled':'Cancelled','no-show':'No-show','paid':'Paid','partial':'Part-paid','unpaid':'Unpaid','available':'Available','away':'Away today','inactive':'Inactive'};
  const status = (s) => '<span class="status ' + s + '">' + esc(labels[s] || s) + '</span>';
  const btn = (text, action, id = '', style = 'secondary small', ico = '') => '<button class="button ' + style + '" data-action="' + action + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + (ico ? icon(ico) : '') + esc(text) + '</button>';
  function matches(p) {const q = ui.search.trim().toLowerCase();return !q || [p.name,p.id,p.phone,p.city].join(' ').toLowerCase().includes(q) || (q.replace(/\D/g,'').length >= 3 && p.phone.replace(/\D/g,'').includes(q.replace(/\D/g,'')));}
  function persist() {try{localStorage.setItem(storageKey,JSON.stringify(db));storageOkay=true;}catch{storageOkay=false;} $('#storage-label').textContent = storageOkay ? 'Changes saved in this browser' : 'Storage unavailable · changes last for this session';}
  function log(message,type) {db.activity.unshift({id:'E'+Date.now()+Math.random().toString(16).slice(2,5),message,at:new Date().toISOString(),type}); db.activity = db.activity.slice(0,30);}
  function toast(message,error = false,undo = false) {
    if(undo)document.querySelectorAll('.toast-action').forEach(button=>button.closest('.toast').remove());
    const el = document.createElement('div');el.className='toast' + (error?' error':'');el.innerHTML=icon(error?'info':'checkCircle')+'<span>'+esc(message)+'</span>'+(undo?'<button class="toast-action" data-action="undo">Undo</button>':'');
    $('#toast-stack').append(el);setTimeout(()=>el.remove(),undo?10000:5000);
  }
  function avatar(p,color = 'teal',size = '') {return '<span class="avatar '+color+' '+size+'">'+esc(initials(p.name))+'</span>';}
  function patientCell(p,sub) {return '<button class="patient-cell" data-action="patient-detail" data-id="'+esc(p.id)+'">'+avatar(p,['teal','blue','purple','amber','rose'][Number(p.id.slice(1))%5])+'<span class="patient-meta"><span class="primary-text">'+esc(p.name)+'</span><span class="secondary-text">'+esc(sub || p.id+' · '+p.age+' yrs · '+p.gender)+'</span></span></button>';}
  function empty(title,subtitle = '',action = '') {return '<div class="empty-state">'+icon('search')+'<strong>'+esc(title)+'</strong><p>'+esc(subtitle)+'</p>'+action+'</div>';}
  function statCard(title,value,foot,ico,color = 'teal') {return '<div class="stat-card"><div class="stat-top"><span class="stat-label">'+title+'</span><span class="stat-icon '+color+'">'+icon(ico)+'</span></div><div class="stat-value">'+value+'</div><div class="stat-foot">'+foot+'</div></div>';}
  function heading(title,subtitle,actions = '') {return '<section class="page-heading"><div><div class="eyebrow">'+workspace.label+'</div><h1 class="page-title">'+title+'</h1><p class="subtitle">'+subtitle+'</p></div><div class="heading-actions">'+actions+'</div></section>';}
  function doctorSelect(id='doctor-filter') {return '<select class="select" id="'+id+'" aria-label="Filter by doctor"><option value="all">All doctors</option>'+db.doctors.map(d=>'<option value="'+d.id+'"'+(ui.doctor===d.id?' selected':'')+'>'+esc(d.name)+'</option>').join('')+'</select>';}
  function visitsFor(date = ui.date) {return db.visits.filter(v=>v.date===date && matches(patient(v.patientId)) && (ui.doctor==='all' || v.doctorId===ui.doctor));}
  function visitAction(v) {
    if(v.status==='scheduled')return (v.date===today()?(canBook(doctor(v.doctorId),v.date)?btn('Check in','checkin',v.id,'primary small'):btn('Reschedule','edit-visit',v.id,'secondary small')):btn('Details','visit-detail',v.id));
    if(v.status==='waiting')return btn('Call patient','call',v.id,'secondary small');
    if(v.status==='absent')return btn('Open token queue','nav-queue',v.id,'secondary small');
    if(v.status==='called')return btn('Open provider','open-provider',v.id,'primary small','stethoscope');
    if(v.status==='in-consultation')return btn('Open provider','open-provider',v.id,'secondary small','stethoscope');
    if(v.status==='completed'){const i=db.invoices.find(i=>i.visitId===v.id);return i?btn(invBalance(i)?'Collect payment':'Receipt',invBalance(i)?'payment':'receipt',i.id,'ghost small'):btn('Create bill','bill-visit',v.id,'ghost small');}
    return btn('Details','visit-detail',v.id,'ghost small');
  }
  function visitTable(list,limit,compact = false) {
    if(!list.length)return empty('No visits to show','Try a different date, doctor or patient search.',btn('Book a visit','book'));
    const rows=list.slice().sort((a,b)=>a.time.localeCompare(b.time)).slice(0,limit || list.length);
    return '<div class="table-wrap"><table class="data-table '+(compact?'compact-table':'')+'"><thead><tr><th>Patient</th>'+(compact?'<th>Visit</th>':'<th>Time / token</th><th>Doctor</th>')+'<th>Status</th><th class="text-right">Next action</th></tr></thead><tbody>'+rows.map(v=>{const d=doctor(v.doctorId);const when='<button class="text-button" data-action="visit-detail" data-id="'+v.id+'">'+timeLabel(v.time)+'</button>';return '<tr><td>'+patientCell(patient(v.patientId),compact?patient(v.patientId).id+' · '+patient(v.patientId).age+' yrs':'')+'</td>'+(compact?'<td><span class="primary-text">'+esc(d.name)+'</span><span class="secondary-text">'+when+(v.token?' · '+esc(v.token):'')+'</span></td>':'<td>'+when+'<span class="secondary-text">'+(v.token?esc(v.token):esc(v.type))+'</span></td><td><span class="primary-text">'+esc(d.name)+'</span><span class="secondary-text">'+esc(d.specialty)+'</span></td>')+'<td>'+status(v.status)+'</td><td class="text-right">'+visitAction(v)+'</td></tr>';}).join('')+'</tbody></table></div>';
  }
  function renderNav() {
    const items=workspace.items;
    const count=db.visits.filter(v=>v.date===today()&&['waiting','called'].includes(v.status)).length;
    $('#navigation').innerHTML=items.map(([key,ico,label])=>'<a href="#'+key+'" class="nav-item '+(ui.route===key?'active':'')+'"'+(ui.route===key?' aria-current="page"':'')+'>'+icon(ico)+'<span>'+label+'</span>'+(key==='queue'?'<span class="nav-count">'+count+'</span>':'')+'</a>').join('');
    $('#breadcrumb-current').textContent=items.find(x=>x[0]===ui.route)?.[2] || 'Overview';
    $('#workspace-hospital').textContent=db.settings?.hospitalName||'Meadow Hospital';
    const clinician=doctor(ui.clinician);
    $('#profile-name').textContent=workspaceKey==='provider'&&clinician?clinician.name:workspace.label;
    $('#profile-caption').textContent=workspaceKey==='provider'?'Preview as provider':workspace.caption;
    $('#profile-avatar').textContent=workspaceKey==='provider'&&clinician?initials(clinician.name):workspace.initials;
  }
  function overview() {
    const all=db.visits.filter(v=>v.date===today()),waiting=all.filter(v=>['waiting','called'].includes(v.status)),completed=all.filter(v=>v.status==='completed');
    const collected=db.invoices.reduce((s,i)=>s+i.payments.filter(p=>localDate(new Date(p.at))===today()).reduce((n,p)=>n+p.amount,0),0);
    const unpaid=db.invoices.reduce((s,i)=>s+invBalance(i),0);
    let list=visitsFor(today()).filter(v=>ui.tab==='all'||(ui.tab==='scheduled'?v.status==='scheduled':['waiting','called','in-consultation'].includes(v.status)));
    return heading('A good day starts here.','Your reception, all in one place. <span class="nowrap">'+dateLabel(today(),{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</span>',btn('Book a visit','book','','secondary','calendar')+btn('Register patient','register','','primary','plus'))+
      '<div class="hero-note"><span class="stat-icon teal">'+icon('sparkle')+'</span><div><strong>Andhra Pradesh workflows, connected.</strong><span>Manage patient tokens, prepare insurance documents and keep doctor responses connected to the same case.</span></div><button class="text-button" data-action="guide">Explore the demo</button></div>'+
      '<div class="stats-grid">'+statCard("Today's visits",all.filter(active).length,'<span class="positive">'+all.filter(v=>v.status==='scheduled').length+' upcoming</span> appointments','calendar','blue')+statCard('Waiting now',waiting.length,'<span class="positive">'+all.filter(v=>v.status==='in-consultation').length+' patients</span> in consultation','clock','amber')+statCard('Visits completed',completed.length,'Consultations finished today','checkCircle','teal')+statCard('Collected today',money(collected),money(unpaid)+' outstanding overall','wallet','purple')+'</div>'+
      '<div class="dashboard-grid"><div><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Today’s visits <span class="badge">'+all.length+'</span></h2><p class="panel-subtitle">Every patient. A clear next step.</p></div><button class="text-button" data-action="nav-appointments">View all</button></div><div class="toolbar"><div class="tabs">'+[['all','All visits'],['scheduled','Upcoming'],['arrived','Checked in']].map(([k,n])=>'<button class="tab '+(ui.tab===k?'active':'')+'" data-action="overview-tab" data-id="'+k+'">'+n+'</button>').join('')+'</div>'+doctorSelect()+'</div>'+visitTable(list,6,true)+'<div class="panel-footer"><span class="secondary-text">Showing '+Math.min(list.length,6)+' of '+list.length+' matching visits</span>'+btn('See appointments','nav-appointments','','ghost small')+'</div></section>'+
      '<section class="panel queue-overview"><div class="panel-header"><div><h2 class="panel-title">Waiting room</h2><p class="panel-subtitle">Keep the next patient moving.</p></div>'+btn('Manage queue','nav-queue','','secondary small','queue')+'</div><div class="queue-banner">'+(waiting.length?waiting.slice(0,4).map(v=>{const p=patient(v.patientId);return '<button class="mini-patient" data-action="visit-detail" data-id="'+v.id+'"><span class="token">'+esc(v.token)+'</span><span><strong>'+esc(p.name)+'</strong><span class="secondary-text">'+esc(doctor(v.doctorId).specialty)+'</span></span></button>';}).join(''):empty('The waiting room is clear'))+'</div></section></div>'+
      '<div class="dashboard-side"><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Provider availability</h2><p class="panel-subtitle">Today’s consultation rooms</p></div><button class="text-button" data-action="nav-providers">Manage</button></div><div class="doctor-list">'+(db.doctors.filter(d=>d.active!==false).map(d=>{const s=providerState(d);return '<div class="doctor-row">'+avatar(d,d.color)+'<div class="doctor-meta"><strong>'+esc(d.name)+'</strong><span>'+esc(d.specialty)+'</span><span class="doctor-room">Room '+esc(d.room)+' <span class="availability-dot '+(s==='in-consultation'?'busy':s==='away'?'away':'')+'"></span> '+labels[s]+'</span></div></div>';}).join('')||'<p class="field-hint">No active providers. Add one in Providers.</p>')+'</div></section>'+
      '<section class="panel"><div class="panel-header"><h2 class="panel-title">Quick actions</h2></div><div class="quick-actions"><button class="quick-action" data-action="register">'+icon('users')+'<strong>New patient</strong><span>Create a record</span></button><button class="quick-action" data-action="book-walkin">'+icon('plus')+'<strong>Walk-in</strong><span>Join today’s queue</span></button><button class="quick-action" data-action="new-invoice">'+icon('receipt')+'<strong>New bill</strong><span>Add a charge</span></button><button class="quick-action" data-action="nav-reports">'+icon('chart')+'<strong>Day summary</strong><span>See collections</span></button></div></section>'+
      activityPanel()+'</div></div>';
  }
  function activityPanel() {return '<section class="panel"><div class="panel-header"><h2 class="panel-title">Recent activity</h2></div><div class="activity-list">'+db.activity.slice(0,4).map(a=>'<div class="activity-item"><span class="activity-mark">'+icon(a.type==='payment'?'wallet':a.type==='registration'?'users':a.type==='checkin'?'checkCircle':'calendar')+'</span><div class="activity-copy">'+esc(a.message)+'<span class="activity-time">'+ago(a.at)+'</span></div></div>').join('')+'</div></section>';}
  function patientsView() {
    const list=db.patients.filter(matches).slice().sort((a,b)=>b.id.localeCompare(a.id));
    return heading('Patients','Find a familiar face, or welcome someone new.',btn('Register patient','register','','primary','plus'))+
      '<section class="panel"><div class="panel-header"><div><h2 class="panel-title">Patient directory <span class="badge">'+list.length+'</span></h2><p class="panel-subtitle">Search by name, patient ID or phone in the top bar.</p></div><span class="secondary-text">'+db.patients.length+' registered patients</span></div>'+
      (list.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Patient</th><th>Phone</th><th>Town / city</th><th>Visits</th><th>Balance</th><th></th></tr></thead><tbody>'+list.map(p=>{const balance=db.invoices.filter(i=>i.patientId===p.id).reduce((s,i)=>s+invBalance(i),0);return '<tr><td>'+patientCell(p)+'</td><td>'+esc(p.phone||'Not provided')+'</td><td>'+esc(p.city||'—')+'</td><td>'+db.visits.filter(v=>v.patientId===p.id&&active(v)).length+'</td><td><span class="'+(balance?'balance-text':'muted')+'">'+money(balance)+'</span></td><td class="text-right">'+btn('Book visit','book-patient',p.id,'secondary small')+'</td></tr>';}).join('')+'</tbody></table></div>':empty('No matching patients','Try another name, patient ID or phone number.',btn('Register patient','register')))+'</section>';
  }
  function providersView() {
    const q=ui.search.trim().toLowerCase(),list=db.doctors.filter(d=>(!q||[d.name,d.id,d.specialty,d.room,d.phone||'',d.email||''].join(' ').toLowerCase().includes(q))&&(ui.providers==='all'||(ui.providers==='active'?d.active!==false:d.active===false)));
    const current=db.doctors.filter(d=>d.active!==false);
    return heading('Providers','Manage your doctors, consultation fees and availability.',btn('Add provider','add-provider','','primary','plus'))+
      '<div class="stats-grid">'+statCard('Total providers',db.doctors.length,'All provider records','stethoscope','blue')+statCard('Active providers',current.length,'Included in the hospital roster','checkCircle','teal')+statCard('Away today',current.filter(d=>providerAway(d)).length,'Unavailable for today’s new visits','clock','amber')+statCard('Specialties',new Set(current.map(d=>d.specialty.toLowerCase())).size,'Across active providers','hospital','purple')+'</div>'+
      '<div class="provider-toolbar"><div><h2 class="panel-title">Provider directory <span class="badge">'+list.length+'</span></h2><p class="panel-subtitle">Search by name, specialty, provider ID or room in the top bar.</p></div><div class="filter-chips">'+[['all','All providers'],['active','Active'],['inactive','Inactive']].map(([k,n])=>'<button class="chip '+(ui.providers===k?'active':'')+'" data-action="provider-filter" data-id="'+k+'">'+n+'</button>').join('')+'</div></div>'+
      (list.length?'<div class="provider-grid">'+list.map(d=>{const visits=db.visits.filter(v=>v.doctorId===d.id&&v.date===today()&&active(v));return '<section class="panel provider-card"><div class="provider-card-header">'+avatar(d,d.color,'large')+'<div class="provider-identity"><h2>'+esc(d.name)+'</h2><p>'+esc(d.specialty)+'</p><span class="secondary-text">Provider '+esc(d.id)+'</span></div>'+status(providerState(d))+'</div><div class="provider-facts"><div><span>Consultation room</span><strong>'+esc(d.room)+'</strong></div><div><span>Consultation fee</span><strong>'+money(d.fee)+'</strong></div><div><span>Today’s visits</span><strong>'+visits.length+'</strong></div></div>'+((d.phone||d.email)?'<div class="provider-contact">'+(d.phone?'<span>'+esc(d.phone)+'</span>':'')+(d.email?'<span>'+esc(d.email)+'</span>':'')+'</div>':'')+'<div class="provider-card-footer">'+btn('View appointments','provider-appointments',d.id,'ghost small','calendar')+btn('Edit provider','edit-provider',d.id,'secondary small','edit')+'</div></section>';}).join('')+'</div>':empty('No matching providers','Try another search or filter.',btn('Add provider','add-provider')))+
      '<p class="provider-footnote">'+icon('info')+'Mark a provider inactive to stop new bookings. Existing visits, invoices and patient history stay available.</p>';
  }
  function appointmentsView() {
    let list=visitsFor().filter(v=>ui.tab==='all'||v.status===ui.tab);
    return heading('Appointments','A clear schedule. A better patient experience.',btn('Walk-in','book-walkin','','secondary','plus')+btn('Book a visit','book','','primary','calendar'))+
      '<section class="panel"><div class="panel-header"><div class="date-controls"><button class="icon-button" data-action="prev-date" aria-label="Previous day">'+icon('left')+'</button><input class="date-input" type="date" id="view-date" value="'+ui.date+'" aria-label="Appointment date"><button class="icon-button" data-action="next-date" aria-label="Next day">'+icon('chevron')+'</button>'+btn('Today','today','','ghost small')+'</div>'+doctorSelect()+'</div><div class="toolbar"><div class="tabs">'+[['all','All visits'],['scheduled','Scheduled'],['waiting','Waiting'],['completed','Completed'],['cancelled','Cancelled'],['no-show','No-show']].map(([k,n])=>'<button class="tab '+(ui.tab===k?'active':'')+'" data-action="appointment-tab" data-id="'+k+'">'+n+'</button>').join('')+'</div><span class="secondary-text nowrap">'+list.length+' visits</span></div>'+visitTable(list)+'</section>';
  }
  function queueView() {
    const visits=visitsFor(today()),waiting=visits.filter(v=>['waiting','called'].includes(v.status)).sort((a,b)=>new Date(a.checkInAt)-new Date(b.checkInAt)),inRoom=visits.filter(v=>v.status==='in-consultation'),done=visits.filter(v=>v.status==='completed').sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt));
    function card(v) {const p=patient(v.patientId),d=doctor(v.doctorId),mins=Math.max(0,Math.floor((Date.now()-new Date(v.checkInAt))/60000));return '<article class="queue-card"><div class="queue-card-top"><span class="token">'+esc(v.token)+'</span>'+status(v.status)+'</div><button class="patient-cell" data-action="patient-detail" data-id="'+p.id+'">'+avatar(p,d.color)+'<span class="patient-meta"><strong>'+esc(p.name)+'</strong><span class="secondary-text">'+p.id+' · '+p.age+' yrs</span></span></button><div class="queue-card-detail"><span>'+icon('stethoscope')+esc(d.name)+'</span><span>Room '+esc(d.room)+' · '+esc(d.specialty)+'</span></div><div class="queue-card-footer"><span class="wait-time">'+icon(v.status==='completed'?'checkCircle':'clock')+(v.status==='completed'?'Visit completed':v.status==='in-consultation'?'With doctor':mins+' min since arrival')+'</span>'+visitAction(v)+'</div>'+(v.status==='called'?'<button class="text-button return-queue" data-action="return-queue" data-id="'+v.id+'">Return to waiting</button>':'')+'</article>';}
    function col(name,list,tone) {return '<section class="queue-column"><div class="queue-column-header"><h2><span class="column-marker '+tone+'"></span>'+name+'</h2><span class="badge">'+list.length+'</span></div><div class="queue-list">'+(list.length?list.map(card).join(''):empty('All clear',name==='Waiting'?'Check in a scheduled visit or add a walk-in.':'Patients will appear here as visits progress.'))+'</div></section>';}
    return heading('The waiting room, in rhythm.','Today’s queue · tokens follow patients from check-in to completion.',btn('Add walk-in','book-walkin','','primary','plus'))+
      '<div class="toolbar queue-toolbar"><span class="secondary-text">Queue order is based on arrival time.</span>'+doctorSelect()+'</div><div class="queue-board">'+col('Waiting',waiting,'amber')+col('In consultation',inRoom,'blue')+col('Completed',done,'teal')+'</div>';
  }
  function billingView() {
    const list=db.invoices.filter(i=>matches(patient(i.patientId))&&(ui.billing==='all'||(ui.billing==='outstanding'?invBalance(i)>0:invStatus(i)===ui.billing))).sort((a,b)=>b.id.localeCompare(a.id));
    const payments=db.invoices.flatMap(i=>i.payments).filter(p=>localDate(new Date(p.at))===today());
    return heading('Billing & payments','Clear charges, simple collections, fewer loose ends.',btn('Create invoice','new-invoice','','primary','plus'))+
      '<div class="stats-grid finance-grid">'+statCard('Collected today',money(payments.reduce((s,p)=>s+p.amount,0)),payments.length+' payments recorded','wallet','teal')+statCard('Outstanding balance',money(db.invoices.reduce((s,i)=>s+invBalance(i),0)),db.invoices.filter(i=>invBalance(i)>0).length+' invoices awaiting payment','clock','amber')+statCard('Paid invoices',db.invoices.filter(i=>invStatus(i)==='paid').length,'Across this demo workspace','checkCircle','blue')+'</div>'+
      '<section class="panel"><div class="panel-header"><h2 class="panel-title">Invoices <span class="badge">'+list.length+'</span></h2><div class="filter-chips">'+[['all','All'],['outstanding','Outstanding'],['paid','Paid']].map(([k,n])=>'<button class="chip '+(ui.billing===k?'active':'')+'" data-action="billing-filter" data-id="'+k+'">'+n+'</button>').join('')+'</div></div>'+
      (list.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Patient / invoice</th><th>Date</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th></th></tr></thead><tbody>'+list.map(i=>'<tr><td>'+patientCell(patient(i.patientId),i.id)+'</td><td>'+dateLabel(i.date,{day:'numeric',month:'short'})+'</td><td>'+money(invTotal(i))+'</td><td>'+money(i.paid)+'</td><td class="balance-text">'+money(invBalance(i))+'</td><td>'+status(invStatus(i))+'</td><td class="text-right">'+btn(invBalance(i)?'Collect payment':'Receipt',invBalance(i)?'payment':'receipt',i.id,invBalance(i)?'primary small':'secondary small')+'</td></tr>').join('')+'</tbody></table></div>':empty('No matching invoices','Try another filter or create an invoice.'))+'</section>';
  }
  function reportsView() {
    const visits=db.visits.filter(v=>v.date===ui.date),invoices=db.invoices.filter(i=>i.date===ui.date),payments=db.invoices.flatMap(i=>i.payments).filter(p=>localDate(new Date(p.at))===ui.date),collected=payments.reduce((s,p)=>s+p.amount,0);
    const departments=[...new Set(db.doctors.map(d=>d.specialty))].map(name=>({name,count:visits.filter(v=>doctor(v.doctorId)?.specialty===name&&active(v)).length,color:db.doctors.find(d=>d.specialty===name).color}));
    const max=Math.max(1,...departments.map(d=>d.count));
    return heading('A clear picture of the day.','Visits, collections and outstanding payments in one place.',btn('Export summary','export-summary','','secondary','download'))+
      '<div class="toolbar queue-toolbar"><div class="date-controls"><label for="view-date" class="secondary-text">Report date</label><input id="view-date" class="date-input" type="date" value="'+ui.date+'">'+btn('Today','today','','ghost small')+'</div><span class="demo-pill">Sample operational data</span></div>'+
      '<div class="stats-grid">'+statCard('Visits booked',visits.filter(active).length,'Excludes cancelled and no-show visits','calendar','blue')+statCard('Completed visits',visits.filter(v=>v.status==='completed').length,'Consultations finished on selected day','checkCircle','teal')+statCard('Collections',money(collected),'Payments recorded on selected day','wallet','purple')+statCard('Balance due',money(invoices.reduce((s,i)=>s+invBalance(i),0)),'On invoices issued on selected day','clock','amber')+'</div>'+
      '<div class="dashboard-grid"><section class="panel"><div class="panel-header"><div><h2 class="panel-title">Visits by department</h2><p class="panel-subtitle">'+dateLabel(ui.date,{day:'numeric',month:'long',year:'numeric'})+'</p></div></div><div class="collection-bars">'+departments.map(d=>'<div class="bar-row"><div><strong>'+esc(d.name)+'</strong><span>'+d.count+' visits</span></div><div class="bar-track"><div class="bar-fill '+d.color+'" style="width:'+d.count/max*100+'%"></div></div></div>').join('')+'</div><div class="panel-body"><h3 class="section-heading">Visit outcomes</h3><div class="summary-grid">'+[['scheduled','Scheduled'],['waiting','Waiting'],['called','Called'],['in-consultation','In consultation'],['completed','Completed'],['cancelled','Cancelled'],['no-show','No-show']].map(([k,n])=>'<div class="summary-item"><span>'+n+'</span><strong>'+visits.filter(v=>v.status===k).length+'</strong></div>').join('')+'</div></div></section>'+
      '<section class="panel"><div class="panel-header"><h2 class="panel-title">Collection breakdown</h2></div><div class="panel-body">'+['UPI','Cash','Card'].map(method=>'<div class="totals-row"><span>'+method+'</span><strong>'+money(payments.filter(p=>p.method===method).reduce((s,p)=>s+p.amount,0))+'</strong></div>').join('')+'<div class="totals-row invoice-total"><span>Total collected</span><strong>'+money(collected)+'</strong></div><p class="field-hint">Collections are based on payment dates. Balances are based on invoice dates and may include part-paid invoices.</p></div></section></div>';
  }
  function render() {
    renderNav();
    const views={overview,patients:patientsView,providers:providersView,appointments:appointmentsView,queue:queueView,billing:billingView,reports:reportsView};
    const custom=dispatch('render',ui.route,api);
    $('#main').innerHTML=custom || (views[ui.route]||overview)();
    const searchLabel=workspaceKey==='provider'?'Search my patients':ui.route==='providers'?'Search providers':ui.route==='team'?'Search staff':ui.route==='departments'?'Search departments and rooms':ui.route==='audit'?'Search activity':'Search patients, appointments and invoices';
    $('#global-search').placeholder=ui.route==='providers'?'Search providers, specialties or rooms…':ui.route==='team'?'Search names or roles…':ui.route==='departments'?'Search departments or rooms…':ui.route==='audit'?'Search recent activity…':'Find a patient by name or ID…';
    $('#global-search').setAttribute('aria-label',searchLabel);
    if(ui.route==='queue'){$('#global-search').placeholder='Find a token, patient, doctor or room…';$('#global-search').setAttribute('aria-label','Search tokens, patients, doctors and rooms');}
    if(ui.route==='insurance'){$('#global-search').placeholder='Find a case, patient or payer…';$('#global-search').setAttribute('aria-label','Search insurance cases');}
    if(ui.route==='directory'){$('#global-search').placeholder='Find a provider, facility or payer…';$('#global-search').setAttribute('aria-label','Search provider directory');}
    $('#storage-label').textContent=storageOkay?'Shared across workspaces in this browser':'Storage unavailable · changes last for this session';
    document.title=workspace.label+' · CareDesk';
  }
  function navigate(route) {
    if(!routes.includes(route)) {
      const destination=Object.keys(workspaces).find(key=>workspaces[key].items.some(item=>item[0]===route));
      if(destination)location.href='/'+destination+'/#'+route;
      return;
    }
    ui.search='';$('#global-search').value='';ui.route=route;ui.tab='all';ui.doctor='all';ui.date=today();location.hash=route;
    document.body.classList.remove('menu-open');$('#menu-button').setAttribute('aria-expanded','false');render();window.scrollTo({top:0,behavior:'instant'});
  }
  function workspaceMenu() {
    openModal('Choose a workspace','Three focused workspaces. One connected demo.',
      '<div class="workspace-options">'+Object.entries(workspaces).map(([key,w])=>'<a class="workspace-option '+(key===workspaceKey?'current':'')+'" href="/'+key+'/"><span class="stat-icon '+w.color+'">'+icon(w.icon)+'</span><span><strong>'+w.label+(key===workspaceKey?'<span class="workspace-current">Current</span>':'')+'</strong><span>'+w.description+'</span></span>'+icon('chevron')+'</a>').join('')+'</div><p class="field-hint">Changes carry across these workspaces in this browser. Each visitor starts with their own fictional demo data.</p>',
      '<a href="/" class="button secondary">All workspace links</a>'+btn('Close','close-modal','','primary'));
  }
  function shareWorkspace() {
    const url=location.origin+'/'+workspaceKey+'/';
    openModal('Share '+workspace.label,'Anyone with this link can explore the public demo.',
      '<label class="share-label" for="share-url">Workspace link</label><div class="share-input-row"><input id="share-url" readonly value="'+esc(url)+'" aria-label="Workspace link">'+btn('Copy link','copy-workspace','','primary','copy')+'</div><div class="form-message"><strong>A fresh demo for every visitor</strong><p>Only the link is shared. Your browser’s changes are not sent to other visitors. The three workspaces share data when opened in the same browser.</p></div>',
      '<a href="/" class="button secondary">View all three links</a>'+btn('Done','close-modal'));
  }
  async function copyWorkspace() {
    const input=$('#share-url');
    try {await navigator.clipboard.writeText(input.value);toast('Workspace link copied.');}
    catch {input.focus();input.select();toast('Select and copy the highlighted link.');}
  }
  function openModal(title,description,content,footer = '',wide = false) {
    previousFocus=document.activeElement;
    $('#modal-root').innerHTML='<div class="modal-backdrop"><section class="modal '+(wide?'wide':'')+'" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-description"><div class="modal-header"><div><h2 id="modal-title">'+esc(title)+'</h2><p id="modal-description" class="modal-description">'+esc(description)+'</p></div><button class="icon-button" data-action="close-modal" aria-label="Close dialog">'+icon('close')+'</button></div><div class="modal-content">'+content+'</div>'+(footer?'<div class="modal-footer">'+footer+'</div>':'')+'</section></div>';
    document.body.style.overflow='hidden';
    requestAnimationFrame(()=>{const focus=$('.modal input:not([type="hidden"]),.modal select,.modal textarea')||$('.modal button');if(focus)focus.focus();});
  }
  function closeModal() {$('#modal-root').innerHTML='';document.body.style.overflow='';if(previousFocus?.isConnected)previousFocus.focus();}
  function formError(msg) {const el=$('#form-message');if(el){el.className='form-message error';el.textContent=msg;el.hidden=false;el.scrollIntoView({block:'nearest'});}else toast(msg,true);}
  function field(label,input,hint = '',full = false) {return '<div class="field '+(full?'full':'')+'">'+label+input+(hint?'<span class="field-hint">'+hint+'</span>':'')+'</div>';}
  function input(label,name,type='text',value='',attrs='') {return field('<label for="f-'+name+'">'+label+'</label>','<input id="f-'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>');}
  const errorBox = '<div id="form-message" class="form-message error" hidden role="alert"></div>';
  const formFooter = (label,form) => btn('Cancel','close-modal')+'<button type="submit" class="button primary" form="'+form+'">'+label+'</button>';
  function providerModal(id='') {
    const d=id?doctor(id):null,upcoming=d?db.visits.filter(v=>v.doctorId===d.id&&v.date>=today()&&v.status==='scheduled').length:0;
    openModal(d?'Edit provider':'Add a provider',d?d.name+' · '+d.id:'Set up a doctor for appointments, check-in and billing.',
      '<form id="provider-form" data-provider="'+(d?.id||'')+'" data-snapshot="'+esc(d&&window.CareDeskDirectoryData?window.CareDeskDirectoryData.snapshot(api,d.id):'')+'">'+errorBox+'<div class="form-grid">'+
      input('Provider name <span class="required">*</span>','providerName','text',d?.name||'','required maxlength="70" placeholder="e.g. Dr. Kavya Sen"')+
      input('Specialty <span class="required">*</span>','specialty','text',d?.specialty||'','required maxlength="60" list="specialty-list" placeholder="e.g. General Medicine"')+
      '<datalist id="specialty-list">'+[...new Set(db.doctors.map(d=>d.specialty))].map(s=>'<option value="'+esc(s)+'"></option>').join('')+'</datalist>'+
      input('Consultation room <span class="required">*</span>','room','text',d?.room||'','required maxlength="30" placeholder="e.g. 105"')+
      input('Consultation fee (₹) <span class="required">*</span>','fee','number',d?.fee??'','required min="0" max="100000" step="1"')+
      input('Phone number','providerPhone','tel',d?.phone||'','maxlength="20" placeholder="Optional"')+
      input('Email','providerEmail','email',d?.email||'','maxlength="100" placeholder="Optional"')+
      field('<label for="f-availability">Availability</label>','<select id="f-availability" name="availability"><option value="Available">Available</option><option value="Away"'+(d?.status==='Away'&&d.awayDate>=today()?' selected':'')+'>Away on selected date</option></select>','Away blocks new visits and check-in on the selected day.')+
      input('Away date','awayDate','date',d?.status==='Away'&&d.awayDate>=today()?d.awayDate:today(),'min="'+today()+'"')+
      '</div><label class="checkbox-row provider-active"><input type="checkbox" name="active"'+(!d||d.active!==false?' checked':'')+'> Active provider · allow appointment booking</label>'+
      (upcoming?'<div class="form-message warning"><strong>'+upcoming+' scheduled '+(upcoming===1?'visit':'visits')+'</strong><p>If you mark this provider inactive, review and reschedule these appointments before check-in. Visits already in the queue can still be completed.</p></div>':'')+
      '<p class="field-hint">Fee changes apply to newly booked visits. Existing appointment fees and invoices stay unchanged. “In consultation” is updated automatically by the queue.</p></form>',
      formFooter(d?'Save provider':'Add provider','provider-form'));
  }
  function registerModal() {
    openModal('Welcome a new patient','A few essentials are all you need to get started.',
      '<form id="register-form">'+errorBox+'<div class="form-grid">'+input('Full name <span class="required">*</span>','name','text','','required maxlength="70" autocomplete="off" placeholder="e.g. Ananya Rao"')+input('Age <span class="required">*</span>','age','number','','required min="0" max="120" step="1" placeholder="Years"')+
      field('<label for="f-gender">Gender</label>','<select id="f-gender" name="gender"><option value="Female">Female</option><option value="Male">Male</option><option value="Other">Other</option><option value="Not specified">Prefer not to say</option></select>')+
      input('Phone number','phone','tel','','maxlength="20" placeholder="10–15 digits, optional" autocomplete="off"')+input('Town / city','city','text','','maxlength="60" placeholder="Town or village"')+
      field('<label for="f-bloodGroup">Blood group</label>','<select id="f-bloodGroup" name="bloodGroup"><option value="">Not provided</option>'+['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(b=>'<option>'+b+'</option>').join('')+'</select>')+'</div><div id="duplicate-warning" hidden class="form-message warning"></div><label id="duplicate-confirm" hidden class="checkbox-row"><input type="checkbox" name="separatePatient"> Create a separate patient record after reviewing the matches</label><label class="checkbox-row"><input type="checkbox" name="bookNext" checked> Book a visit after registration</label></form>',
      formFooter('Register patient','register-form'));
  }
  function duplicateMatches(name,phone) {const digits=phone.replace(/\D/g,'');return db.patients.filter(p=>(digits.length>=10&&digits===p.phone.replace(/\D/g,''))||(name.trim().length>=3&&p.name.toLowerCase()===name.trim().toLowerCase()));}
  function patientOptions(selected) {return '<option value="">Select a patient</option>'+db.patients.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>'<option value="'+p.id+'"'+(p.id===selected?' selected':'')+'>'+esc(p.name)+' · '+p.id+'</option>').join('');}
  function bookingDoctorOptions(date,selected) {return '<option value="">Select a doctor</option>'+db.doctors.filter(d=>d.active!==false||d.id===selected).map(d=>{const f=db.directory?.facilities.find(item=>item.id===d.directory?.facilityId);return '<option value="'+d.id+'"'+(selected===d.id?' selected':'')+(!canBook(d,date)?' disabled':'')+'>'+esc(d.name)+' · '+esc(d.specialty)+(f?' · '+esc(f.city):'')+(d.active===false?' (inactive)':providerAway(d,date)?' (away on selected day)':'')+'</option>';}).join('');}
  function bookingModal(patientId='',walkin=false,visitId='',doctorId='') {
    const v=visitId?visit(visitId):null, date=v?.date||(walkin?today():ui.date),selected=patientId||v?.patientId||'';
    openModal(v?'Edit appointment':walkin?'Register a walk-in':'Book a visit',walkin?'Create a same-day visit and add the patient to the waiting queue.':'Appointment slots are 15 minutes. Select a patient and doctor.',
      '<form id="booking-form" data-visit="'+(visitId||'')+'">'+errorBox+'<input type="hidden" name="walkin" value="'+walkin+'"><div class="form-grid">'+
      field('<label for="patient-picker-search">Find patient</label>','<input id="patient-picker-search" type="search" placeholder="Name, ID or phone"><select id="f-patientId" name="patientId" aria-label="Select patient" required>'+patientOptions(selected)+'</select>','New here? '+(v?'Select the correct existing patient.':'<button type="button" class="text-button" data-action="register">Register a new patient</button>'),true)+
      field('<label for="f-doctorId">Doctor <span class="required">*</span></label>','<select id="f-doctorId" name="doctorId" required>'+bookingDoctorOptions(date,v?.doctorId||doctorId)+'</select>','<button type="button" class="text-button" data-action="nav-directory">View provider directory</button>')+
      field('<label for="f-type">Visit type</label>','<select id="f-type" name="type"><option'+(v?.type==='Consultation'?' selected':'')+'>Consultation</option><option'+(v?.type==='Follow-up'?' selected':'')+'>Follow-up</option></select>')+
      input('Date <span class="required">*</span>','date','date',date,'required min="'+today()+'"'+(walkin?' readonly':''))+
      input('Time <span class="required">*</span>','time','time',v?.time||'11:30','required step="900" min="08:00" max="19:45"')+
      field('<label for="f-notes">Reception note</label>','<textarea id="f-notes" name="notes" rows="2" maxlength="250" placeholder="e.g. Needs wheelchair assistance">'+esc(v?.notes||'')+'</textarea>','Optional · use fictional information in this demo.',true)+'</div><div id="booking-fee" class="balance-callout"><span>Consultation fee</span><strong>Select a doctor</strong></div><p class="field-hint">An invoice is created when the patient checks in. Follow-up visits use the same demo fee.</p></form>',
      formFooter(v?'Save appointment':walkin?'Check in walk-in':'Book appointment','booking-form'));
    if(v||doctorId)updateBookingFee();
  }
  function updateBookingFee() {const d=doctor($('#f-doctorId')?.value),v=visit($('#booking-form')?.dataset.visit);if($('#booking-fee'))$('#booking-fee').innerHTML='<span>Consultation fee</span><strong>'+(d?money(v&&v.doctorId===d.id?v.consultationFee??d.fee:d.fee):'Select a doctor')+'</strong>';}
  function patientDetail(id) {
    const p=patient(id);if(!p)return;
    const visits=db.visits.filter(v=>v.patientId===id).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)),invoices=db.invoices.filter(i=>i.patientId===id);
    openModal(p.name,'Patient record · '+p.id,'<div class="detail-header">'+avatar(p,'teal','large')+'<div><strong>'+esc(p.name)+'</strong><span class="secondary-text">'+p.id+' · '+p.age+' years · '+esc(p.gender)+'</span></div></div><div class="detail-grid">'+[['Phone',p.phone||'Not provided'],['Town / city',p.city||'Not provided'],['Blood group',p.bloodGroup||'Not provided'],['Outstanding',money(invoices.reduce((s,i)=>s+invBalance(i),0))]].map(([n,v])=>'<div class="detail-item"><span>'+n+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div><h3 class="section-heading">Visit history</h3>'+
      (visits.length?'<div class="table-wrap"><table class="data-table"><thead><tr><th>Date / time</th><th>Doctor</th><th>Status</th><th></th></tr></thead><tbody>'+visits.map(v=>'<tr><td>'+dateLabel(v.date)+'<span class="secondary-text">'+timeLabel(v.time)+'</span></td><td>'+esc(doctor(v.doctorId).name)+'</td><td>'+status(v.status)+'</td><td>'+btn('Details','visit-detail',v.id,'ghost small')+'</td></tr>').join('')+'</tbody></table></div>':empty('No visits yet','Book this patient’s first appointment.'))+
      '<h3 class="section-heading">Invoices</h3>'+(invoices.length?invoices.map(i=>'<div class="totals-row"><span>'+i.id+' · '+money(invTotal(i))+' '+status(invStatus(i))+'</span>'+btn(invBalance(i)?'Collect payment':'Receipt',invBalance(i)?'payment':'receipt',i.id,'ghost small')+'</div>').join(''):'<p class="muted">No invoices yet.</p>'),
      btn('Close','close-modal')+btn('Book a visit','book-patient',id,'primary','calendar'),true);
  }
  function visitDetail(id) {
    const v=visit(id);if(!v)return;const p=patient(v.patientId),d=doctor(v.doctorId),i=db.invoices.find(i=>i.visitId===id);
    openModal('Visit details',p.name+' · '+p.id,'<div class="detail-header">'+avatar(p,d.color,'large')+'<div><strong>'+esc(p.name)+'</strong><span class="secondary-text">'+v.id+(v.token?' · Token '+v.token:'')+'</span></div>'+status(v.status)+'</div><div class="detail-grid">'+[['Date',dateLabel(v.date,{weekday:'long',day:'numeric',month:'long'})],['Time',timeLabel(v.time)],['Doctor',d.name],['Department',d.specialty+' · Room '+d.room],['Visit type',v.type],['Phone',p.phone||'Not provided']].map(([n,val])=>'<div class="detail-item"><span>'+n+'</span><strong>'+esc(val)+'</strong></div>').join('')+'</div>'+(v.notes?'<h3 class="section-heading">Reception note</h3><p>'+esc(v.notes)+'</p>':'')+
      (i?'<div class="balance-callout"><span>'+i.id+' · '+status(invStatus(i))+'</span><strong>'+money(invBalance(i))+' due</strong></div>':'<p class="field-hint">The consultation invoice is created at check-in.</p>')+
      (v.status==='scheduled'?'<div class="row-actions">'+btn('Reschedule','edit-visit',id,'secondary small','edit')+btn('Cancel visit','cancel-confirm',id,'ghost small danger')+(v.date<=today()?btn('Mark no-show','noshow-confirm',id,'ghost small'):'')+'</div>':''),
      btn('Close','close-modal')+(i&&invBalance(i)?btn('Collect payment','payment',i.id,'secondary'):'')+(!['cancelled','no-show'].includes(v.status)&&!(v.status==='scheduled'&&v.date!==today())?visitAction(v):''));
  }
  function invoiceDetails(i) {return '<div class="table-wrap"><table class="data-table invoice-lines"><thead><tr><th>Charge</th><th>Qty</th><th class="text-right">Amount</th></tr></thead><tbody>'+i.items.map(l=>'<tr><td>'+esc(l.description)+'</td><td>'+l.quantity+'</td><td class="text-right">'+money(l.unitPrice*l.quantity)+'</td></tr>').join('')+'</tbody></table></div><div class="totals-row"><span>Subtotal</span><strong>'+money(i.items.reduce((s,l)=>s+l.quantity*l.unitPrice,0))+'</strong></div><div class="totals-row"><span>Discount</span><span>− '+money(i.discount)+'</span></div><div class="totals-row invoice-total"><span>Invoice total</span><strong>'+money(invTotal(i))+'</strong></div><div class="totals-row"><span>Paid</span><span>'+money(i.paid)+'</span></div><div class="balance-callout"><span>Balance due</span><strong>'+money(invBalance(i))+'</strong></div>';}
  function paymentModal(id) {
    const i=invoice(id);if(!i)return;if(!invBalance(i))return receiptModal(id);
    openModal('Collect payment',patient(i.patientId).name+' · '+i.id,invoiceDetails(i)+'<form id="payment-form" data-invoice="'+id+'">'+errorBox+'<div class="form-grid">'+input('Payment amount (₹) <span class="required">*</span>','amount','number',invBalance(i),'required min="1" max="'+invBalance(i)+'" step="1"')+field('<label for="f-method">Payment method</label>','<select name="method" id="f-method"><option>UPI</option><option>Cash</option><option>Card</option></select>')+'</div><p class="field-hint">Record a full or partial payment. This demo does not process a real transaction.</p></form>',formFooter('Record payment','payment-form'));
  }
  function receiptBody(i) {return '<div class="receipt-head"><div class="brand-mark">✚</div><h3>'+esc(db.settings?.hospitalName||'Meadow Hospital')+'</h3><p>DEMO RECEIPT · '+esc(i.id)+'</p><span>'+dateLabel(i.date,{day:'numeric',month:'long',year:'numeric'})+'</span></div><div class="detail-grid"><div class="detail-item"><span>Patient</span><strong>'+esc(patient(i.patientId).name)+'</strong></div><div class="detail-item"><span>Patient ID</span><strong>'+i.patientId+'</strong></div></div>'+invoiceDetails(i)+'<h3 class="section-heading">Payment history</h3>'+(i.payments.length?'<div class="payment-history">'+i.payments.map(p=>'<div class="totals-row"><span>'+esc(p.method)+' · '+new Date(p.at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+'</span><strong>'+money(p.amount)+'</strong></div>').join('')+'</div>':'<p class="muted">No payments recorded.</p>')+'<p class="field-hint">Fictional sample receipt. No real payment was processed.</p>';}
  function receiptModal(id) {const i=invoice(id);if(!i)return;openModal('Invoice & receipt',i.id+' · '+labels[invStatus(i)],receiptBody(i),btn('Close','close-modal')+(invBalance(i)?btn('Collect payment','payment',id,'secondary'):'')+btn('Print receipt','print',id,'primary','print'));}
  function newInvoiceModal(visitId='') {
    const v=visitId?visit(visitId):null,d=v?doctor(v.doctorId):null;
    const fee=v?.consultationFee??d?.fee;
    if(v&&db.invoices.some(i=>i.visitId===v.id))return paymentModal(db.invoices.find(i=>i.visitId===v.id).id);
    openModal('Create an invoice','Add a simple charge to an existing patient record.','<form id="invoice-form" data-visit="'+visitId+'">'+errorBox+'<div class="form-grid">'+field('<label for="f-patientId">Patient <span class="required">*</span></label>','<select id="f-patientId" name="patientId" required>'+patientOptions(v?.patientId)+'</select>','',true)+input('Description <span class="required">*</span>','description','text',d?'Consultation · '+d.specialty:'','required maxlength="100" placeholder="e.g. Consultation fee"')+input('Unit price (₹) <span class="required">*</span>','price','number',fee??'','required min="0" max="100000" step="1"')+input('Quantity','quantity','number',1,'required min="1" max="99" step="1"')+input('Discount (₹)','discount','number',0,'required min="0" step="1"')+'</div><div class="balance-callout"><span>Invoice total</span><strong id="new-invoice-total">'+money(fee||0)+'</strong></div><p class="field-hint">This demo uses simple charges with no tax calculation.</p></form>',formFooter('Create invoice','invoice-form'));
  }
  function confirmVisit(id,kind) {
    const v=visit(id);if(!v)return;
    openModal(kind==='cancelled'?'Cancel this appointment?':'Mark as no-show?',patient(v.patientId).name+' · '+dateLabel(v.date)+' · '+timeLabel(v.time),'<p>This visit with '+esc(doctor(v.doctorId).name)+' will remain in appointment history with the updated status.</p>',btn('Keep appointment','close-modal')+btn(kind==='cancelled'?'Cancel appointment':'Mark no-show',kind==='cancelled'?'cancel-visit':'noshow-visit',id,'danger'));
  }
  function guideModal() {
    const steps=workspaceKey==='provider'?
      [['Choose your provider','Use Preview as to explore one doctor’s assigned visits.','nav-my-day'],['Call and start a visit','Patients checked in at reception appear in your queue.','nav-my-day'],['Document the consultation','Save a draft, record the plan and complete the visit.','nav-consultations'],['Respond to insurance tasks','Review requested evidence and send a response back to the linked case.','nav-documentation']]:
      workspaceKey==='admin'?
      [['Set up providers','Manage specialties, consultation rooms, fees and availability.','nav-providers'],['Set AP queue preferences','Choose Telugu, English or bilingual token displays.','nav-ap-settings'],['Review payer profiles','Edit demonstration rule versions, owners and checklist guidance.','nav-ap-settings'],['Follow hospital activity','Review appointments, visits, payments and administrative changes.','nav-audit']]:
      [['Manage patient tokens','Call, recall, print slips and handle temporary absence.','nav-queue'],['Review an insurance case','Open AP-104 and run the simulated workflow assistant.','nav-insurance'],['Complete the doctor handoff','Use the provider-task link to supply the requested sample evidence.','nav-insurance'],['Explore payer responses','Review the packet, then simulate a query or authorization.','nav-insurance']];
    openModal('Explore '+workspace.label,'A connected hospital workflow with fictional sample data.',
      '<div class="guide-steps">'+steps.map(([n,t,a],idx)=>'<button class="guide-step" data-action="'+a+'"><span class="guide-step-number">'+(idx+1)+'</span><span><strong>'+n+'</strong><span>'+t+'</span></span>'+icon('chevron')+'</button>').join('')+'</div><div class="form-message"><strong>About this prototype</strong><p>Use fictional information only. Changes are saved in this browser and shared across its three workspaces. Role labels are for the demo; they do not restrict access. Workflow assistance and payer responses are simulations. This prototype does not send documents or messages, create real orders or process payments.</p></div>',btn('Switch workspace','workspace-menu')+btn('Start exploring','close-modal','','primary'));
  }
  function ensureInvoice(v) {
    let i=db.invoices.find(i=>i.visitId===v.id);if(i)return i;
    const d=doctor(v.doctorId);
    i={id:'INV'+db.nextInvoice++,patientId:v.patientId,visitId:v.id,date:today(),items:[{description:'Consultation · '+d.specialty,quantity:1,unitPrice:v.consultationFee??d.fee}],discount:0,paid:0,paymentMethod:'',payments:[]};
    db.invoices.push(i);return i;
  }
  function checkIn(v) {
    if(v.status!=='scheduled'){toast('This patient is already checked in or the visit is closed.',true);return false;}
    if(v.date!==today()){toast('Only today’s appointments can be checked in.',true);return false;}
    if(!canBook(doctor(v.doctorId),v.date)){toast('This provider is inactive or away today. Reschedule the visit with an available provider.',true);return false;}
    v.status='waiting';v.checkInAt=new Date().toISOString();window.CareDeskOps.allocateToken(api,v);ensureInvoice(v);log(patient(v.patientId).name+' checked in · '+v.token,'checkin');return true;
  }
  function transition(id,next) {
    const v=visit(id);if(!v)return;
    const allowed={waiting:['called'],called:['in-consultation','waiting'],absent:['waiting'],'in-consultation':['completed'],scheduled:['cancelled','no-show']};
    if(!(allowed[v.status]||[]).includes(next)){toast('This visit has already changed. Please review its current status.',true);return;}
    if(next==='called') {if(window.CareDeskTokens?.requestCall){window.CareDeskTokens.requestCall(id,api);return;}try{window.CareDeskOps.queueAction(api,'call',id);closeModal();persist();render();toast(v.token+' called · Room '+doctor(v.doctorId).room);}catch(error){toast(error.message,true);}return;}
    if(next==='in-consultation'&&v.date!==today()){toast('Only today’s checked-in visits can start a consultation.',true);return;}
    if(next==='in-consultation'&&db.visits.some(x=>x.date===v.date&&x.doctorId===v.doctorId&&x.status==='in-consultation')){toast(doctor(v.doctorId).name+' is already in a consultation. Complete that visit first.',true);return;}
    const prior={status:v.status,completedAt:v.completedAt};
    v.status=next;if(next==='completed')v.completedAt=new Date().toISOString();
    const event={id:'E'+Date.now(),message:patient(v.patientId).name+' · '+labels[next],at:new Date().toISOString(),type:'appointment'};
    db.activity.unshift(event);pendingUndo={id,next,prior,eventId:event.id,until:Date.now()+10000};
    closeModal();persist();render();toast(patient(v.patientId).name+' · '+labels[next],false,true);
  }
  function undoTransition() {
    const u=pendingUndo;if(!u||Date.now()>u.until){toast('The undo window has ended.',true);return;}
    const v=visit(u.id);if(!v||v.status!==u.next){toast('The visit has changed since that action.',true);return;}
    if(u.prior.status==='in-consultation'&&db.visits.some(x=>x.id!==v.id&&x.date===v.date&&x.doctorId===v.doctorId&&x.status==='in-consultation')){toast('This doctor has started another consultation.',true);return;}
    Object.assign(v,u.prior);
    if(u.next==='completed'&&v.clinical?.finalizedAt){v.clinical.finalizedAt=null;v.clinical.revision=(Number(v.clinical.revision)||0)+1;}
    db.activity=db.activity.filter(x=>x.id!==u.eventId);pendingUndo=null;document.querySelectorAll('.toast-action').forEach(button=>button.closest('.toast').remove());closeModal();persist();render();toast('Visit status restored.');
  }
  function downloadSummary() {
    const v=db.visits.filter(v=>v.date===ui.date),i=db.invoices.filter(i=>i.date===ui.date),p=db.invoices.flatMap(i=>i.payments).filter(p=>localDate(new Date(p.at))===ui.date);
    const rows=[['CareDesk demo daily summary',ui.date],['Metric','Value'],['Visits booked',v.filter(active).length],['Completed',v.filter(x=>x.status==='completed').length],['Cancelled',v.filter(x=>x.status==='cancelled').length],['No-show',v.filter(x=>x.status==='no-show').length],['Collections INR',p.reduce((s,p)=>s+p.amount,0)],['Balance on invoices dated this day INR',i.reduce((s,i)=>s+invBalance(i),0)],...['UPI','Cash','Card'].map(m=>[m+' collections INR',p.filter(x=>x.method===m).reduce((s,p)=>s+p.amount,0)])];
    const blob=new Blob([rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download='caredesk-summary-'+ui.date+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Daily summary exported.');
  }
  document.addEventListener('click',e=>{
    if(document.body.classList.contains('menu-open')&&!e.target.closest('.sidebar,#menu-button')){document.body.classList.remove('menu-open');$('#menu-button').setAttribute('aria-expanded','false');return;}
    const link=e.target.closest('a[href^="#"]');
    if(link){const route=link.getAttribute('href').slice(1);if(routes.includes(route)){e.preventDefault();closeModal();navigate(route);return;}}
    const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,id=el.dataset.id;
    if(a.startsWith('nav-')){closeModal();navigate(a.slice(4));return;}
    if(dispatch('action',a,id,el,api))return;
    const map={
      'workspace-menu':workspaceMenu,'share-workspace':shareWorkspace,'copy-workspace':copyWorkspace,
      'open-provider':()=>{const v=visit(id);if(v)location.href='/provider/?doctor='+encodeURIComponent(v.doctorId)+'#my-day';},
      menu:()=>{const open=document.body.classList.toggle('menu-open');$('#menu-button').setAttribute('aria-expanded',String(open));},
      'close-modal':closeModal,guide:guideModal,register:registerModal,book:()=>bookingModal(),'book-patient':()=>bookingModal(id),'book-walkin':()=>bookingModal('',true),'edit-visit':()=>bookingModal('',false,id),
      'patient-detail':()=>patientDetail(id),'visit-detail':()=>visitDetail(id),payment:()=>paymentModal(id),receipt:()=>receiptModal(id),'new-invoice':()=>newInvoiceModal(),'bill-visit':()=>newInvoiceModal(id),
      'add-provider':()=>providerModal(),'edit-provider':()=>providerModal(id),'provider-filter':()=>{ui.providers=id;render();},
      'provider-appointments':()=>{location.href='/front-office/?doctor='+encodeURIComponent(id)+'#appointments';},
      checkin:()=>{const v=visit(id);if(v&&checkIn(v)){closeModal();persist();render();toast(patient(v.patientId).name+' checked in · '+v.token);}},
      call:()=>transition(id,'called'),start:()=>transition(id,'in-consultation'),complete:()=>transition(id,'completed'),'return-queue':()=>transition(id,'waiting'),undo:undoTransition,
      'cancel-confirm':()=>confirmVisit(id,'cancelled'),'noshow-confirm':()=>confirmVisit(id,'no-show'),'cancel-visit':()=>transition(id,'cancelled'),'noshow-visit':()=>transition(id,'no-show'),
      'overview-tab':()=>{ui.tab=id;render();},'appointment-tab':()=>{ui.tab=id;render();},'billing-filter':()=>{ui.billing=id;render();},
      'prev-date':()=>{ui.date=window.CareDeskOps.shiftDate(ui.date,-1);render();},'next-date':()=>{ui.date=window.CareDeskOps.shiftDate(ui.date,1);render();},today:()=>{ui.date=today();render();},
      'export-summary':downloadSummary,
      print:()=>{$('#print-receipt').innerHTML=receiptBody(invoice(id));window.print();},
      'reset-confirm':()=>openModal('Reset the demo?','Start again with the original sample patients.','<p>This removes your demo changes in this browser, across all three workspaces, including patients, visits, clinical notes, provider directory records and update requests, insurance cases, documentation tasks, staff and payment records.</p>',btn('Keep my changes','close-modal')+btn('Reset demo','reset','','danger')),
      reset:()=>{db=window.CareDeskSeed();normalizeAll();pendingUndo=null;ui.search='';ui.providers='all';$('#global-search').value='';persist();closeModal();navigate(workspace.home);toast('The demo is ready for a fresh start.');}
    };
    if(map[a])map[a]();
  });
  document.addEventListener('input',e=>{
    if(dispatch('input',e,api))return;
    if(e.target.id==='global-search'){ui.search=e.target.value;render();}
    if(e.target.closest('#register-form')&&['name','phone'].includes(e.target.name)) {
      const form=$('#register-form'),dups=duplicateMatches(form.elements.name.value,form.elements.phone.value),warn=$('#duplicate-warning'),confirm=$('#duplicate-confirm');
      warn.hidden=!dups.length;confirm.hidden=!dups.length;warn.innerHTML='<strong>Possible existing patient</strong><p>'+dups.map(p=>esc(p.name)+' · '+p.id).join('<br>')+'</p><span>A family can share a phone number. Review these records before creating another.</span>';
      form.elements.separatePatient.checked=false;
    }
    if(e.target.id==='patient-picker-search') {
      const q=e.target.value.trim().toLowerCase(),select=$('#f-patientId'),selected=select.value;
      select.innerHTML='<option value="">Select a patient</option>'+db.patients.filter(p=>[p.name,p.id,p.phone].join(' ').toLowerCase().includes(q)||q.replace(/\D/g,'').length>=3&&p.phone.replace(/\D/g,'').includes(q.replace(/\D/g,''))).map(p=>'<option value="'+p.id+'"'+(p.id===selected?' selected':'')+'>'+esc(p.name)+' · '+p.id+'</option>').join('');
    }
    if(e.target.closest('#invoice-form')) {const f=$('#invoice-form');$('#new-invoice-total').textContent=money(Math.max(0,Number(f.elements.price.value)*Number(f.elements.quantity.value)-Number(f.elements.discount.value)));}
  });
  document.addEventListener('change',e=>{
    if(dispatch('change',e,api))return;
    if(e.target.id==='doctor-filter'){ui.doctor=e.target.value;render();}
    if(e.target.id==='view-date'&&e.target.value){ui.date=e.target.value;render();}
    if(e.target.id==='f-doctorId')updateBookingFee();
    if(e.target.id==='f-date'&&$('#booking-form')){const select=$('#f-doctorId'),selected=select.value;select.innerHTML=bookingDoctorOptions(e.target.value,selected);updateBookingFee();}
  });
  document.addEventListener('submit',e=>{
    e.preventDefault();const f=e.target;if(!f.checkValidity()){f.reportValidity();return;}const data=Object.fromEntries(new FormData(f));if(e.submitter?.name)data[e.submitter.name]=e.submitter.value;pendingUndo=null;document.querySelectorAll('.toast-action').forEach(button=>button.remove());
    if(dispatch('submit',f,data,api,e))return;
    if(f.id==='provider-form') {
      const d=f.dataset.provider?doctor(f.dataset.provider):null,name=data.providerName.trim(),specialtyInput=data.specialty.trim(),room=data.room.trim(),fee=Number(data.fee),phone=data.providerPhone.trim(),digits=phone.replace(/\D/g,'');
      if(d&&window.CareDeskDirectoryData&&f.dataset.snapshot!==window.CareDeskDirectoryData.snapshot(api,d.id))return formError('This provider was updated in another workspace. Close and reopen the form before saving.');
      if(name.replace(/^Dr\.?\s*/i,'').trim().length<2)return formError('Enter the provider’s name.');
      if(specialtyInput.length<2||!room)return formError('Enter a specialty and consultation room.');
      if(!Number.isInteger(fee)||fee<0||fee>100000)return formError('Enter a consultation fee from ₹0 to ₹1,00,000 in whole rupees.');
      if(phone&&(!/^[+\d ()-]+$/.test(phone)||digits.length<10||digits.length>15))return formError('Use a 10–15 digit phone number, or leave it blank.');
      if(!['Available','Away'].includes(data.availability))return formError('Choose the provider’s availability.');
      if(data.availability==='Away'&&(!/^\d{4}-\d{2}-\d{2}$/.test(data.awayDate||'')||data.awayDate<today()||new Date(data.awayDate+'T12:00:00Z').toISOString().slice(0,10)!==data.awayDate))return formError('Choose today or a future valid date for the provider’s absence.');
      const specialty=db.doctors.find(x=>x.specialty.toLowerCase()===specialtyInput.toLowerCase())?.specialty||specialtyInput;
      if(db.doctors.some(x=>x.id!==d?.id&&x.name.toLowerCase().replace(/^dr\.?\s*/,'')===name.toLowerCase().replace(/^dr\.?\s*/,'')&&x.specialty.toLowerCase()===specialty.toLowerCase()))return formError('A provider with this name and specialty already exists. Edit the existing record.');
      const record=d||{id:'D'+(Math.max(0,...db.doctors.map(x=>Number(x.id.replace(/\D/g,''))||0))+1),color:['teal','blue','purple','amber'][db.doctors.length%4]};
      Object.assign(record,{name,specialty,room,fee,phone,email:data.providerEmail.trim(),active:!!data.active,status:data.availability,awayDate:data.availability==='Away'?data.awayDate:null,initials:initials(name)});
      if(!d)db.doctors.push(record);
      window.CareDeskDirectoryData?.normalize(api);
      log(name+' · provider '+(d?'updated':'added'),'provider');persist();closeModal();render();toast(d?'Provider updated.':'Provider added · '+record.id);
    }
    if(f.id==='register-form') {
      const name=data.name.trim(),age=Number(data.age),phone=data.phone.trim(),digits=phone.replace(/\D/g,'');
      if(name.length<2)return formError('Enter the patient’s full name.');
      if(!Number.isInteger(age)||age<0||age>120)return formError('Enter an age from 0 to 120.');
      if(phone&&(!/^[+\d ()-]+$/.test(phone)||digits.length<10||digits.length>15))return formError('Use a 10–15 digit phone number, or leave it blank.');
      if(duplicateMatches(name,phone).length&&!data.separatePatient)return formError('Review the possible matches and confirm a separate record if needed.');
      const p={id:'P'+db.nextPatient++,name,age,gender:data.gender,phone,city:data.city.trim(),bloodGroup:data.bloodGroup,createdAt:new Date().toISOString()};
      db.patients.push(p);log(name+' registered · '+p.id,'registration');persist();render();closeModal();toast('Patient registered · '+p.id);
      if(data.bookNext)bookingModal(p.id);
    }
    if(f.id==='booking-form') {
      const p=patient(data.patientId),d=doctor(data.doctorId),v=f.dataset.visit?visit(f.dataset.visit):null;
      if(!p||!d)return formError('Select a patient and a doctor.');
      if(!canBook(d,data.date))return formError(d.active===false?'This provider is inactive. Choose another provider.':'This provider is away on the selected day. Choose another date or doctor.');
      if(data.date<today())return formError('Choose today or a future date.');
      if(data.walkin==='true'&&data.date!==today())return formError('Walk-ins must be scheduled for today.');
      if(!/^(0[8-9]|1[0-9]):(00|15|30|45)$/.test(data.time))return formError('Choose a 15-minute slot between 8:00 AM and 7:45 PM.');
      if(v&&v.status!=='scheduled')return formError('Only scheduled appointments can be edited.');
      if(db.visits.some(x=>x.id!==v?.id&&x.date===data.date&&x.doctorId===d.id&&x.time===data.time&&active(x)))return formError('This doctor already has a visit at that time. Choose another 15-minute slot.');
      if(db.visits.some(x=>x.id!==v?.id&&x.patientId===p.id&&x.date===data.date&&x.time===data.time&&active(x)))return formError('This patient already has an appointment at that time.');
      const record=v||{id:'V'+db.nextVisit++,status:'scheduled',token:null,checkInAt:null,completedAt:null,createdAt:new Date().toISOString()};
      const consultationFee=v&&v.doctorId===d.id?(v.consultationFee??d.fee):d.fee;
      try {if(v)window.CareDeskOps.reassignVisitDoctor(api,v,d.id);}catch(error){return formError(error.message);}
      Object.assign(record,{patientId:p.id,doctorId:d.id,date:data.date,time:data.time,type:data.type,notes:data.notes.trim(),consultationFee});if(!v)db.visits.push(record);
      if(data.walkin==='true')checkIn(record);else log(p.name+' · '+(v?'appointment rescheduled':'appointment booked'),'appointment');
      persist();closeModal();render();toast(data.walkin==='true'?p.name+' checked in · '+record.token:v?'Appointment updated.':'Appointment booked for '+dateLabel(data.date)+' at '+timeLabel(data.time));
    }
    if(f.id==='payment-form') {
      const i=invoice(f.dataset.invoice),amount=Number(data.amount);
      if(!i||!Number.isInteger(amount)||amount<=0||amount>invBalance(i))return formError('Enter a whole-rupee amount between ₹1 and the remaining balance.');
      if(!['UPI','Cash','Card'].includes(data.method))return formError('Select a payment method.');
      i.payments.push({amount,method:data.method,at:new Date().toISOString()});i.paid=i.payments.reduce((s,p)=>s+p.amount,0);i.paymentMethod=data.method;
      log(money(amount)+' received from '+patient(i.patientId).name,'payment');persist();closeModal();render();toast(money(amount)+' payment recorded.');receiptModal(i.id);
    }
    if(f.id==='invoice-form') {
      const p=patient(data.patientId),price=Number(data.price),quantity=Number(data.quantity),discount=Number(data.discount);
      if(!p)return formError('Select a patient.');
      if(!data.description.trim())return formError('Add a charge description.');
      if(![price,quantity,discount].every(Number.isInteger)||price<0||price>100000||quantity<1||quantity>99||discount<0||discount>price*quantity)return formError('Check the price and quantity. Discount cannot exceed the subtotal.');
      const v=f.dataset.visit?visit(f.dataset.visit):null;if(v&&v.patientId!==p.id)return formError('The invoice patient must match this visit.');
      if(v&&db.invoices.some(i=>i.visitId===v.id))return formError('This visit already has an invoice.');
      const i={id:'INV'+db.nextInvoice++,patientId:p.id,visitId:v?.id||null,date:today(),items:[{description:data.description.trim(),quantity,unitPrice:price}],discount,paid:0,paymentMethod:'',payments:[]};
      db.invoices.push(i);log(i.id+' created for '+p.name,'payment');persist();closeModal();render();toast('Invoice created · '+i.id);paymentModal(i.id);
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){if($('#modal-root').children.length)closeModal();else{document.body.classList.remove('menu-open');$('#menu-button').setAttribute('aria-expanded','false');}}
    if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!$('#modal-root').children.length){e.preventDefault();$('#global-search').focus();}
    if(e.key==='Tab'&&$('#modal-root').children.length) {
      const nodes=[...$('.modal').querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]')].filter(n=>!n.disabled&&n.getClientRects().length);
      if(nodes.length){const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
    }
  });
  const api = {get db(){return db;},get ui(){return ui;},workspace:workspaceKey,ops:window.CareDeskOps,$,esc,icon,today,localDate,dateLabel,timeLabel,money,ago,initials,status,btn,avatar,heading,statCard,empty,patient,doctor,visit,invoice,invBalance,invTotal,active,providerState,providerAway,canBook,patientDetail,providerModal,bookingModal,openModal,closeModal,formError,field,input,errorBox,formFooter,toast,log,persist,render,navigate,ensureInvoice,transition};
  function normalizeAll() {
    normalizeProviderData();
    modules.forEach(module=>module.normalize?.(api));
    if(!doctor(ui.clinician))ui.clinician=db.doctors.find(d=>d.active!==false)?.id||db.doctors[0]?.id;
  }
  window.addEventListener('hashchange',()=>{const route=location.hash.slice(1);if(routes.includes(route)&&ui.route!==route)navigate(route);});
  window.addEventListener('storage',e=>{
    if(e.key!==storageKey||!e.newValue)return;
    try {
      const incoming=JSON.parse(e.newValue);
      if(incoming.version!==1||!['patients','doctors','visits','invoices','activity'].every(key=>Array.isArray(incoming[key])))return;
      db=incoming;normalizeAll();pendingUndo=null;
      document.querySelectorAll('.toast-action').forEach(button=>button.remove());
      render();
      if($('#modal-root').children.length)toast('Another workspace updated the demo. Review your changes before saving.');
    } catch {}
  });
  $('#hospital-icon').innerHTML=icon(workspace.icon);$('#reset-icon').innerHTML=icon('reset');$('#search-icon').innerHTML=icon('search');$('#help-button').innerHTML=icon('help');$('#menu-button').innerHTML=icon('menu');
  $('#share-button').innerHTML=icon('share')+'<span>Share</span>';
  normalizeAll();
  ui.route=routes.includes(location.hash.slice(1))?location.hash.slice(1):workspace.home;
  persist();render();if(recovered)toast('A fresh sample workspace has been loaded.');
  setInterval(()=>{if((ui.route==='queue'||ui.route==='my-day')&&!$('#modal-root').children.length)render();},60000);
})();
