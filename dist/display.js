/* Patient display deliberately renders no patient names, IDs, clinical notes or insurance details. */
(() => {
  'use strict';
  const storageKey='caredesk-front-office-demo-v1';
  const $=s=>document.querySelector(s);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const serviceDate=()=>window.CareDeskOps?.serviceDate?.()||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  let db=null,mode='bilingual',manualLanguage=false,usingSample=true,storageOkay=true,noticeTimer=null;
  function text(en,te,small=true) {
    if(mode==='te')return '<span lang="te">'+esc(te)+'</span>';
    if(mode==='en')return esc(en);
    return '<span class="token-label">'+esc(en)+(small?'<small lang="te">'+esc(te)+'</small>':' / '+esc(te))+'</span>';
  }
  function read() {
    try {
      const raw=localStorage.getItem(storageKey),stored=raw?JSON.parse(raw):null;
      if(stored&&Array.isArray(stored.visits)&&Array.isArray(stored.doctors)){db=stored;usingSample=false;}
      else if(!db){db=window.CareDeskSeed();usingSample=true;}
      storageOkay=true;
    } catch {storageOkay=false;if(!db)db=window.CareDeskSeed();}
    if(!manualLanguage&&['en','te','bilingual'].includes(db.settings?.tokenLanguage))mode=db.settings.tokenLanguage;
  }
  function pauseFor(id) {
    try{return window.CareDeskOps.queueState({db,today:serviceDate,doctor:doctorId=>db.doctors.find(d=>d.id===doctorId)},id).paused;}catch{return false;}
  }
  const byArrival=(a,b)=>(new Date(a.checkInAt||a.createdAt).getTime()||0)-(new Date(b.checkInAt||b.createdAt).getTime()||0);
  function clock() {
    const now=new Date();
    $('#display-time').textContent=now.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'});
    $('#display-date').textContent=now.toLocaleDateString(mode==='te'?'te-IN':'en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',year:'numeric'})+' · IST';
  }
  function roomCard(room,doctors,visits) {
    const ids=new Set(doctors.map(d=>d.id)),list=visits.filter(v=>ids.has(v.doctorId)),paused=doctors.every(d=>pauseFor(d.id));
    const called=list.filter(v=>v.status==='called').sort((a,b)=>String(b.lastCalledAt||b.calledAt||'').localeCompare(String(a.lastCalledAt||a.calledAt||''))),consulting=list.filter(v=>v.status==='in-consultation'),waiting=list.filter(v=>v.status==='waiting').sort(byArrival);
    const shown=called.map(v=>v.token).join(' / '),inRoom=consulting.map(v=>v.token).join(' / ');
    return '<section class="display-room '+(paused?'paused':'')+'"><div class="display-room-header"><h2>'+text('Room','గది')+' <strong>'+esc(room)+'</strong></h2><span class="display-room-state '+(paused?'paused':'')+'">'+text(paused?'Queue paused':'Queue open',paused?'క్యూకి విరామం':'క్యూ కొనసాగుతోంది')+'</span></div><div class="display-now '+(!shown?'empty':'')+'"><span>'+text(paused?'Please wait':'Now calling',paused?'దయచేసి వేచి ఉండండి':'ఇప్పుడు పిలుస్తున్నారు')+'</span><strong>'+esc(paused?'—':shown||'—')+'</strong></div><div class="display-with-doctor"><span>'+text('In consultation','సంప్రదింపులో')+'</span><strong>'+esc(inRoom||'—')+'</strong></div><div class="display-next"><span>'+text('Waiting tokens','వేచి ఉన్న టోకెన్లు')+'</span><div class="display-next-list">'+(waiting.length?waiting.slice(0,4).map(v=>'<strong>'+esc(v.token)+'</strong>').join(''):'<em>'+text('No waiting tokens','వేచి ఉన్న టోకెన్లు లేవు')+'</em>')+'</div></div></section>';
  }
  function render() {
    if(!db)return;
    const today=serviceDate(),visits=db.visits.filter(v=>v.date===today&&v.token&&['waiting','called','in-consultation','absent'].includes(v.status));
    const doctors=db.doctors.filter(d=>d.active!==false||visits.some(v=>v.doctorId===d.id)),rooms=new Map();
    doctors.forEach(d=>{const room=String(d.room||'Reception');if(!rooms.has(room))rooms.set(room,[]);rooms.get(room).push(d);});
    $('#display-hospital').textContent=db.settings?.hospitalName||'Meadow Hospital';
    $('#display-tagline').innerHTML=text('Patient token display','రోగుల టోకెన్ ప్రదర్శన',false);
    $('#display-title').innerHTML=text('Please watch for your token.','మీ టోకెన్ కోసం చూడండి.');
    $('#display-kicker').textContent=mode==='te'?'టోకెన్ ప్రదర్శన · డెమో':'LIVE TOKEN BOARD · DEMO';
    $('#display-language').value=mode;
    $('#display-refresh').innerHTML=text('Refresh','రిఫ్రెష్');
    $('#display-fullscreen').innerHTML=text(document.fullscreenElement?'Exit full screen':'Full screen',document.fullscreenElement?'పూర్తి తెర మూసివేయండి':'పూర్తి తెర');
    $('#display-rooms').innerHTML=rooms.size?[...rooms.entries()].sort(([x],[y])=>x.localeCompare(y,undefined,{numeric:true})).map(([room,staff])=>roomCard(room,staff,visits)).join(''):'<section class="display-empty"><h2>'+text('No active rooms','ప్రస్తుత గదులు లేవు')+'</h2><p>'+text('Please speak to reception.','దయచేసి రిసెప్షన్‌ను సంప్రదించండి.')+'</p></section>';
    $('#display-instruction').innerHTML=text('Please go to the room shown when your token is called.','మీ టోకెన్ పిలిచినప్పుడు చూపిన గదికి వెళ్లండి.');
    $('#display-absence').innerHTML=text('Missed your token? Please speak to reception.','మీ టోకెన్ మిస్ అయ్యిందా? రిసెప్షన్‌ను సంప్రదించండి.');
    $('#display-source').textContent=storageOkay?'Demo display · same browser'+(usingSample?' · sample queue':''):'Demo display · browser storage unavailable';
    $('#display-updated').textContent='Updated '+new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'})+' IST';
    $('#display-return').innerHTML=text('Open reception workspace','రిసెప్షన్ వర్క్‌స్పేస్ తెరవండి');
    document.documentElement.lang=mode==='te'?'te':'en';
    clock();
  }
  function notice(message) {const el=$('#display-message');el.textContent=message;el.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,5000);}
  $('#display-language').addEventListener('change',e=>{mode=e.target.value;manualLanguage=true;render();});
  $('#display-refresh').addEventListener('click',()=>{read();render();notice(mode==='te'?'టోకెన్ ప్రదర్శన రిఫ్రెష్ అయింది.':'Token display refreshed.');});
  $('#display-fullscreen').addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
      else notice('Full screen is unavailable on this device.');
    } catch {notice('Full screen is unavailable in this browser.');}
    render();
  });
  document.addEventListener('fullscreenchange',render);
  window.addEventListener('storage',event=>{if(event.key===storageKey){if(!event.newValue)db=null;read();render();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){read();render();}});
  read();render();
  setInterval(clock,15000);
  setInterval(()=>{read();render();},60000);
})();
