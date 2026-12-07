/* CareDesk token desk. Queue decisions are enforced by the shared operations engine. */
(() => {
  'use strict';
  const language = a => a.db.settings?.tokenLanguage || 'bilingual';
  const day = a => window.CareDeskOps?.serviceDate?.() || a.today();
  const words = {
    waiting:['Waiting','వేచి ఉన్నారు'], called:['Called','పిలిచారు'], 'in-consultation':['In consultation','సంప్రదింపులో'], absent:['Temporarily absent','తాత్కాలికంగా లేరు'], completed:['Completed','పూర్తయ్యింది']
  };
  function normalize(a) {
    a.db.settings ||= {};
    if (!['en','te','bilingual'].includes(a.db.settings.tokenLanguage)) a.db.settings.tokenLanguage='bilingual';
    if (!['active','waiting','called','in-consultation','absent','completed'].includes(a.ui.tokenStatus)) a.ui.tokenStatus='active';
  }
  function label(en,te,a,small=true) {
    const mode=language(a);
    if(mode==='te')return '<span lang="te">'+a.esc(te)+'</span>';
    if(mode==='en')return a.esc(en);
    return '<span class="token-label">'+a.esc(en)+(small?'<small lang="te">'+a.esc(te)+'</small>':' / '+a.esc(te))+'</span>';
  }
  function button(en,te,action,id,a,style='secondary small',ico='',disabled=false) {
    return '<button type="button" class="button '+style+' token-button" data-action="'+action+'"'+(id?' data-id="'+a.esc(id)+'"':'')+' aria-label="'+a.esc(language(a)==='te'?te:en)+'"'+(disabled?' disabled':'')+'>'+(ico?a.icon(ico):'')+label(en,te,a)+'</button>';
  }
  function state(s,a) {const w=words[s]||[s,s];return '<span class="status token-status '+a.esc(s)+'">'+label(w[0],w[1],a)+'</span>';}
  function queueState(a,id) {try{return window.CareDeskOps?.queueState(a,id)||{paused:false};}catch{return {paused:false};}}
  const arrivalSort=(x,y)=>(new Date(x.checkInAt||x.createdAt).getTime()||0)-(new Date(y.checkInAt||y.createdAt).getTime()||0)||String(x.token).localeCompare(String(y.token));
  const todayVisits=a=>a.db.visits.filter(v=>v.date===day(a)&&v.token&&['waiting','called','in-consultation','absent','completed'].includes(v.status));
  function insuranceCase(v,a) {return (a.db.insuranceCases||[]).find(c=>(c.visitId||c.visit_id)===v.id);}
  function insuranceLine(v,a) {
    const c=insuranceCase(v,a);
    if(!c)return '<span class="token-insurance-none">'+label('No insurance case linked','బీమా కేసు జత చేయలేదు',a)+'</span>';
    let s;try{s=window.CareDeskOps.summary(c,a);}catch{s={label:'Review case',tone:'neutral'};}
    const tone=['teal','green','amber','blue','purple','red','rose','neutral','success','warning','danger'].includes(s.tone)?s.tone:'neutral';
    return '<button type="button" class="token-insurance '+tone+'" data-action="tokens-insurance" data-id="'+a.esc(c.id)+'"><span>'+a.esc(s.label||'Review case')+'</span><small>'+a.esc(s.owner||'Insurance desk')+'</small></button>';
  }
  function doctorCard(d,list,a) {
    const pause=queueState(a,d.id),waiting=list.filter(v=>v.status==='waiting').sort(arrivalSort),called=list.find(v=>v.status==='called'),consulting=list.find(v=>v.status==='in-consultation'),absent=list.filter(v=>v.status==='absent');
    const canCall=!pause.paused&&!called&&!consulting&&waiting.length>0;
    return '<article class="panel token-doctor-card '+(pause.paused?'paused':'')+'"><div class="token-doctor-top">'+a.avatar(d,d.color)+'<div><h2>'+a.esc(d.name)+'</h2><p>'+a.esc(d.specialty)+' · '+label('Room','గది',a,false)+' '+a.esc(d.room)+'</p></div><span class="token-running '+(pause.paused?'paused':'')+'">'+label(pause.paused?'Paused':'Queue open',pause.paused?'విరామంలో':'క్యూ కొనసాగుతోంది',a)+'</span></div><div class="token-doctor-current"><div><span>'+label('Now called','ఇప్పుడు పిలిచిన టోకెన్',a)+'</span><strong>'+a.esc(called?.token||'—')+'</strong></div><div><span>'+label('With doctor','వైద్యుని వద్ద',a)+'</span><strong>'+a.esc(consulting?.token||'—')+'</strong></div><div><span>'+label('Waiting','వేచి ఉన్నారు',a)+'</span><strong>'+waiting.length+'</strong></div></div>'+(pause.paused?'<p class="token-pause-reason">'+a.icon('clock')+a.esc(pause.reason||'Queue paused by staff.')+'</p>':'')+'<div class="token-doctor-footer">'+(called?button('Recall token','మళ్లీ పిలవండి','tokens-recall',called.id,a,'primary small','queue',pause.paused):button('Call next token','తదుపరి టోకెన్ పిలవండి','tokens-call-next',d.id,a,'primary small','queue',!canCall))+(pause.paused?button('Resume queue','క్యూ కొనసాగించండి','tokens-resume',d.id,a,'secondary small','check'):button('Pause queue','క్యూకి విరామం','tokens-pause',d.id,a,'secondary small','clock'))+'</div><p class="token-doctor-hint">'+(consulting?label('Complete the current consultation before calling the next token.','ప్రస్తుత సంప్రదింపు పూర్తయిన తర్వాత తదుపరి టోకెన్‌ను పిలవండి.',a):absent.length?label(absent.length+' temporarily absent; rejoin when they return.',absent.length+' మంది తాత్కాలికంగా లేరు; తిరిగి వచ్చినప్పుడు క్యూలో చేర్చండి.',a):label('Tokens follow check-in order. Staff manage clinical priority separately.','చెక్-ఇన్ క్రమంలో టోకెన్లు. వైద్య ప్రాధాన్యతను సిబ్బంది నిర్ణయిస్తారు.',a))+'<br><span>'+label('Recall guidance','మళ్లీ చేర్చే విధానం',a,false)+': '+a.esc(a.db.settings?.recallPolicy||'Return to original arrival order')+'</span></p></article>';
  }
  function patientActions(v,a) {
    const pause=queueState(a,v.doctorId),blocked=pause.paused||a.db.visits.some(x=>x.date===v.date&&x.doctorId===v.doctorId&&x.id!==v.id&&['called','in-consultation'].includes(x.status));
    let html='';
    if(v.status==='waiting')html+=button('Call token','టోకెన్ పిలవండి','tokens-call',v.id,a,'primary small','queue',blocked);
    if(v.status==='called')html+=button('Recall token','మళ్లీ పిలవండి','tokens-recall',v.id,a,'secondary small','queue',pause.paused)+button('Open provider','వైద్యుని పోర్టల్','open-provider',v.id,a,'primary small','stethoscope');
    if(v.status==='in-consultation')html+=button('Open provider','వైద్యుని పోర్టల్','open-provider',v.id,a,'primary small','stethoscope');
    if(v.status==='absent')html+=button('Rejoin queue','క్యూలో చేర్చండి','tokens-rejoin',v.id,a,'primary small','check');
    if(['waiting','called'].includes(v.status))html+=button('Mark absent','లేరని గుర్తించండి','tokens-absent',v.id,a,'ghost small');
    if(v.status==='called')html+=button('Announce token','టోకెన్ ప్రకటించండి','tokens-announce',v.id,a,'ghost small');
    if(v.status==='completed') {
      const bill=a.db.invoices.find(i=>i.visitId===v.id);
      if(bill)html+=button(a.invBalance(bill)?'Collect payment':'Receipt',a.invBalance(bill)?'చెల్లింపు నమోదు':'రసీదు',a.invBalance(bill)?'payment':'receipt',bill.id,a,'secondary small','receipt');
      else html+=button('Create bill','బిల్లు సృష్టించండి','bill-visit',v.id,a,'secondary small','receipt');
    }
    return html;
  }
  function tokenCard(v,a) {
    const p=a.patient(v.patientId),d=a.doctor(v.doctorId),minutes=v.checkInAt?Math.max(0,Math.floor((Date.now()-new Date(v.checkInAt).getTime())/60000)):null;
    return '<article class="token-patient-card '+a.esc(v.status)+'"><div class="token-patient-top"><span class="token-large">'+a.esc(v.token)+'</span>'+state(v.status,a)+'</div><button type="button" class="patient-cell" data-action="patient-detail" data-id="'+a.esc(p.id)+'">'+a.avatar(p,d.color)+'<span class="patient-meta"><strong>'+a.esc(p.name)+'</strong><span class="secondary-text">'+a.esc(p.id)+' · '+p.age+' yrs</span></span></button><div class="token-visit-meta"><span>'+a.icon('stethoscope')+a.esc(d.name)+'</span><span>'+label('Room','గది',a,false)+' '+a.esc(d.room)+' · '+a.timeLabel(v.time)+'</span><span>'+a.icon('clock')+(minutes===null?label('Arrival recorded','రాక నమోదు అయింది',a):label(minutes+' min since arrival',minutes+' నిమిషాల క్రితం వచ్చారు',a))+'</span></div>'+(v.status==='absent'?'<div class="token-absence-note"><strong>'+label('Staff note','సిబ్బంది గమనిక',a)+'</strong><span>'+a.esc(v.absentReason||v.queueAbsentReason||v.queueReason||'Patient temporarily away from the queue.')+'</span></div>':'')+'<div class="token-insurance-line"><span>'+label('Insurance','బీమా',a)+'</span>'+insuranceLine(v,a)+'</div><div class="token-patient-actions">'+patientActions(v,a)+'</div><div class="token-card-bottom">'+button('Print token','టోకెన్ ముద్రించండి','tokens-slip',v.id,a,'ghost small','print')+button('Visit details','విజిట్ వివరాలు','visit-detail',v.id,a,'ghost small')+'</div></article>';
  }
  function render(route,a) {
    if(route!=='queue')return '';
    normalize(a);
    const all=todayVisits(a),q=String(a.ui.search||'').trim().toLowerCase(),selected=a.ui.doctor||'all';
    const doctors=a.db.doctors.filter(d=>(d.active!==false||all.some(v=>v.doctorId===d.id))&&(selected==='all'||selected===d.id));
    const list=all.filter(v=>(selected==='all'||v.doctorId===selected)&&(a.ui.tokenStatus==='active'?v.status!=='completed':v.status===a.ui.tokenStatus)&&(!q||[v.token,a.patient(v.patientId)?.name,a.patient(v.patientId)?.id,a.doctor(v.doctorId)?.name,a.doctor(v.doctorId)?.room].join(' ').toLowerCase().includes(q))).sort(arrivalSort);
    const stats=[['Waiting','వేచి ఉన్నారు','waiting','clock','amber'],['Called','పిలిచారు','called','queue','purple'],['With doctor','వైద్యుని వద్ద','in-consultation','stethoscope','blue'],['Temporarily absent','తాత్కాలికంగా లేరు','absent','users','rose']];
    const dateText=a.dateLabel(day(a),{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    return a.heading(language(a)==='te'?'టోకెన్ల క్యూ':'Every token. A clear next step.',dateText+' · '+(language(a)==='en'?'Hospital day · India Standard Time':'ఆసుపత్రి రోజు · India Standard Time'),'<a class="button secondary" href="/display/" target="_blank" rel="noopener">'+a.icon('grid')+label('Open patient display','టోకెన్ ప్రదర్శన తెరవండి',a)+'</a>'+button('Add walk-in','వాక్-ఇన్ చేర్చండి','book-walkin','',a,'primary','plus'))+
      '<div class="token-intro"><span class="stat-icon teal">'+a.icon('queue')+'</span><div><strong>'+label('Call, recall and keep the queue moving.','పిలవండి, మళ్లీ పిలవండి, క్యూను కొనసాగించండి.',a)+'</strong><p>'+label('Clinical queue and insurance paperwork have separate statuses. Insurance status does not change token order.','వైద్య క్యూ, బీమా పత్రాల స్థితి వేర్వేరు. బీమా స్థితి టోకెన్ క్రమాన్ని మార్చదు.',a)+'</p></div></div>'+
      '<div class="stats-grid token-stats">'+stats.map(([en,te,key,ico,color])=>a.statCard(label(en,te,a),all.filter(v=>v.status===key).length,label('Across today’s queues','ఈరోజు అన్ని క్యూలు',a),ico,color)).join('')+'</div>'+
      '<div class="token-toolbar"><div class="token-select-group"><label for="tokens-doctor">'+label('Doctor queue','వైద్యుని క్యూ',a)+'</label><select class="select" id="tokens-doctor"><option value="all">'+(language(a)==='te'?'వైద్యులందరూ':'All doctors')+'</option>'+a.db.doctors.map(d=>'<option value="'+a.esc(d.id)+'"'+(selected===d.id?' selected':'')+'>'+a.esc(d.name)+'</option>').join('')+'</select></div><div class="token-select-group"><label for="tokens-language">Language / భాష</label><select class="select" id="tokens-language"><option value="bilingual"'+(language(a)==='bilingual'?' selected':'')+'>English + తెలుగు</option><option value="en"'+(language(a)==='en'?' selected':'')+'>English</option><option value="te"'+(language(a)==='te'?' selected':'')+'>తెలుగు</option></select></div></div>'+
      '<div class="token-doctor-grid">'+doctors.map(d=>doctorCard(d,all.filter(v=>v.doctorId===d.id),a)).join('')+'</div>'+
      '<section class="token-board-section"><div class="token-board-heading"><h2 class="panel-title">'+label('Patient tokens','రోగుల టోకెన్లు',a)+' <span class="badge">'+list.length+'</span></h2><div class="filter-chips">'+[['active','Active queue','ప్రస్తుత క్యూ'],['waiting','Waiting','వేచి ఉన్నారు'],['called','Called','పిలిచారు'],['in-consultation','With doctor','వైద్యుని వద్ద'],['absent','Absent','లేరు'],['completed','Completed','పూర్తయ్యింది']].map(([key,en,te])=>'<button class="chip '+(a.ui.tokenStatus===key?'active':'')+'" data-action="tokens-filter" data-id="'+key+'" aria-label="'+en+'">'+label(en,te,a)+'</button>').join('')+'</div></div>'+(list.length?'<div class="token-patient-grid">'+list.map(v=>tokenCard(v,a)).join('')+'</div>':a.empty(language(a)==='te'?'టోకెన్లు లేవు':'No tokens to show',language(a)==='te'?'వేరే ఫిల్టర్ ఎంచుకోండి లేదా రోగిని చెక్-ఇన్ చేయండి.':'Choose another filter or check in a patient at reception.'))+'</section><p class="token-footnote">'+a.icon('info')+label('Demo only. The patient display updates in another tab of this browser. No SMS or WhatsApp messages are sent.','ఇది డెమో మాత్రమే. ఇదే బ్రౌజర్‌లోని మరో ట్యాబ్‌లో ప్రదర్శన మారుతుంది. SMS లేదా WhatsApp సందేశాలు పంపబడవు.',a)+'</p>';
  }
  function run(action,id,payload,a) {
    if(!window.CareDeskOps?.queueAction){a.toast('Queue controls are unavailable. Refresh the workspace.',true);return false;}
    try {window.CareDeskOps.queueAction(a,action,id,payload||{});a.persist();a.closeModal();a.render();return true;}
    catch(error){a.formError(error.message||'The queue changed. Review the current token status.');return false;}
  }
  function reasonModal(action,id,a) {
    const isPause=action==='pause',isCall=action==='call',record=isPause?a.doctor(id):a.visit(id);if(!record)return;
    const title=isPause?'Pause this doctor’s queue?':isCall?'Call ahead of queue?':'Mark token temporarily absent?';
    const description=isPause?record.name+' · Room '+record.room:record.token+' · '+a.patient(record.patientId).name;
    const hint=isPause?'New token calls stop until staff resume this queue. Existing consultations can finish.':isCall?'Earlier tokens are waiting. Record the clinician or authorized staff instruction for this order change. The application does not determine clinical priority.':'The token stays linked to the visit. Rejoin the queue when the patient returns.';
    const placeholder=isPause?'e.g. Doctor briefly unavailable':isCall?'e.g. Called ahead on the duty clinician’s instruction':'e.g. Patient is at the insurance counter';
    a.openModal(title,description,'<form id="tokens-reason-form" data-operation="'+action+'" data-record="'+a.esc(id)+'">'+a.errorBox+'<div class="field"><label for="tokens-reason">Reason / కారణం <span class="required">*</span></label><textarea id="tokens-reason" name="reason" required minlength="3" maxlength="160" rows="3" placeholder="'+a.esc(placeholder)+'"></textarea><span class="field-hint">'+a.esc(hint)+'</span></div></form>',a.formFooter(isPause?'Pause queue':isCall?'Call with recorded reason':'Mark temporarily absent','tokens-reason-form'));
  }
  function requestCall(id,a) {
    const v=a.visit(id);
    const ready=v&&v.date===day(a)&&v.status==='waiting'&&!queueState(a,v.doctorId).paused&&!a.db.visits.some(x=>x.id!==v.id&&x.doctorId===v.doctorId&&x.date===v.date&&['called','in-consultation'].includes(x.status));
    if(ready&&window.CareDeskOps?.outOfOrder?.(a,v)){reasonModal('call',id,a);return false;}
    const success=run('call',id,{},a);
    if(success)a.toast('Token '+v.token+' called.');
    return success;
  }
  function slip(v,a) {
    const d=a.doctor(v.doctorId);
    return '<article class="token-slip"><div class="token-slip-brand">✚</div><h3>'+a.esc(a.db.settings?.hospitalName||'Meadow Hospital')+'</h3><p class="token-slip-caption">Consultation token <span lang="te">సంప్రదింపు టోకెన్</span></p><strong class="token-slip-number">'+a.esc(v.token)+'</strong><div class="token-slip-row"><span>Doctor / <span lang="te">వైద్యుడు</span></span><strong>'+a.esc(d.name)+'</strong></div><div class="token-slip-row"><span>Room / <span lang="te">గది</span></span><strong>'+a.esc(d.room)+'</strong></div><div class="token-slip-row"><span>Date / <span lang="te">తేదీ</span></span><strong>'+a.dateLabel(v.date,{day:'numeric',month:'short',year:'numeric'})+'</strong></div><p class="token-slip-instruction">Please wait until your token is called.<span lang="te">మీ టోకెన్ పిలిచే వరకు వేచి ఉండండి.</span></p><p class="token-slip-footer">CareDesk demo · Fictional sample token</p></article>';
  }
  function announce(v,a) {
    if(!v||v.status!=='called'){a.toast('Call this token before announcing it.',true);return;}
    if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){a.toast('Voice announcements are unavailable on this device. Please call the token manually.',true);return;}
    const d=a.doctor(v.doctorId),voices=window.speechSynthesis.getVoices(),te=voices.find(x=>/^te(?:-|_)/i.test(x.lang)),en=voices.find(x=>/^en[-_]IN/i.test(x.lang))||voices.find(x=>/^en(?:-|_)/i.test(x.lang));
    const mode=language(a),text=mode==='te'&&te?'టోకెన్ '+v.token+'. దయచేసి '+d.room+' గదికి రండి.':'Token '+v.token+'. Please proceed to room '+d.room+'.';
    const speech=new SpeechSynthesisUtterance(text);speech.lang=mode==='te'&&te?'te-IN':'en-IN';if(mode==='te'&&te)speech.voice=te;else if(en)speech.voice=en;speech.rate=.88;
    speech.onerror=()=>a.toast('The device could not play the announcement. Please call the token manually.',true);
    try {window.speechSynthesis.cancel();window.speechSynthesis.speak(speech);if(mode!=='en'&&!te)a.toast('English announcement requested. A Telugu voice is not installed on this device.');else a.toast('Token announcement requested on this device.');
      if(mode==='bilingual'&&te){const second=new SpeechSynthesisUtterance('టోకెన్ '+v.token+'. దయచేసి '+d.room+' గదికి రండి.');second.lang='te-IN';second.voice=te;second.rate=.88;window.speechSynthesis.speak(second);}
    } catch {a.toast('Voice playback is unavailable. Please call the token manually.',true);}
  }
  function action(name,id,element,a) {
    if(!name.startsWith('tokens-'))return false;
    if(name==='tokens-filter'){a.ui.tokenStatus=id;a.render();return true;}
    if(name==='tokens-pause'||name==='tokens-absent'){reasonModal(name==='tokens-pause'?'pause':'absent',id,a);return true;}
    if(name==='tokens-call-next') {
      const next=todayVisits(a).filter(v=>v.doctorId===id&&v.status==='waiting').sort(arrivalSort)[0];
      if(!next)a.toast('There are no waiting tokens for this doctor.',true);else if(run('call',next.id,{},a))a.toast('Token '+next.token+' called.');return true;
    }
    if(name==='tokens-call'){requestCall(id,a);return true;}
    if(['tokens-recall','tokens-rejoin','tokens-resume'].includes(name)) {
      const operation=name.slice(7),v=a.visit(id);
      if(run(operation,id,operation==='rejoin'?{reason:'Patient returned to the queue.'}:{},a))a.toast(operation==='resume'?'Queue resumed.':operation==='rejoin'?'Token '+v.token+' rejoined the queue.':'Token '+v.token+' '+(operation==='recall'?'recalled.':'called.'));return true;
    }
    if(name==='tokens-slip'){const v=a.visit(id);if(v?.token)a.openModal('Print token / టోకెన్ ముద్రణ','A bilingual token slip for this visit.',slip(v,a),a.btn('Close','close-modal')+a.btn('Print token','tokens-print',id,'primary','print'));return true;}
    if(name==='tokens-print'){const v=a.visit(id);if(v?.token){const root=a.$('#print-receipt');if(root){root.innerHTML=slip(v,a);window.print();}}return true;}
    if(name==='tokens-announce'){announce(a.visit(id),a);return true;}
    if(name==='tokens-insurance'){a.ui.insuranceCase=id;a.navigate('insurance');return true;}
    return false;
  }
  function change(event,a) {
    if(event.target.id==='tokens-doctor'){a.ui.doctor=event.target.value;a.render();return true;}
    if(event.target.id==='tokens-language'){if(['en','te','bilingual'].includes(event.target.value)){a.db.settings.tokenLanguage=event.target.value;a.persist();a.render();}return true;}
    return false;
  }
  function input(){return false;}
  function submit(form,data,a) {
    if(form.id!=='tokens-reason-form')return false;
    const reason=String(data.reason||'').trim();if(reason.length<3||reason.length>160){a.formError('Enter a short reason, between 3 and 160 characters.');return true;}
    const operation=form.dataset.operation,id=form.dataset.record;
    if(!['pause','absent','call'].includes(operation)){a.formError('Open the queue action again.');return true;}
    if(run(operation,id,{reason},a))a.toast(operation==='pause'?'Queue paused.':operation==='call'?'Token called with the staff instruction recorded.':'Token marked temporarily absent.');
    return true;
  }
  window.CareDeskTokens={normalize,render,action,change,input,submit,requestCall};
})();
