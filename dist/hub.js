(() => {
  'use strict';
  const route=location.hash.slice(1);
  const legacy={overview:'front-office',patients:'front-office',providers:'admin',directory:'front-office',appointments:'front-office',queue:'front-office',insurance:'front-office',billing:'front-office',reports:'front-office'};
  if(legacy[route]){location.replace('/'+legacy[route]+'/#'+route);return;}
  try{const db=JSON.parse(localStorage.getItem('caredesk-front-office-demo-v1'));if(db?.settings?.hospitalName)document.querySelector('#hub-hospital').textContent=db.settings.hospitalName;}catch{}
  function toast(message){const el=document.createElement('div');el.className='toast';el.textContent=message;document.querySelector('#toast-stack').append(el);setTimeout(()=>el.remove(),4000);}
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-copy]');
    if(!button)return;
    const url=location.origin+button.dataset.copy;
    try{await navigator.clipboard.writeText(url);toast('Workspace link copied.');}
    catch{const box=document.querySelector('#copy-fallback'),input=document.querySelector('#fallback-url');box.hidden=false;input.value=url;input.focus();input.select();}
  });
  document.querySelector('#dismiss-copy').addEventListener('click',()=>document.querySelector('#copy-fallback').hidden=true);
})();
