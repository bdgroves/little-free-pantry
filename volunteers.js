'use strict';
const states={unknown:'Unchecked',full:'Well stocked',low:'Running low',empty:'Empty',repair:'Needs repair'};
const colors={full:'#197957',low:'#e99918',empty:'#bc3b30',repair:'#6955a7'};
const logKey='lfp-cabinet-checks-v1', ttl=86400000;
let reports={},persistent=true;
try {reports=JSON.parse(localStorage.getItem(logKey)||'{}')||{};}catch{persistent=false;}
const shared=checksEndpoint && location.protocol!=='file:' && new URL(checksEndpoint,location.href).origin===location.origin;
let syncBusy=false;
if(shared){
 reports={};
 byId('privacy').textContent='Team checks are shared and expire after 24 hours. Record only what you see at the cabinet.';
 byId('team').hidden=false;
}
async function syncChecks(id,state){
 if(syncBusy)return;
 syncBusy=true;
 try{
  const opts={cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)};
  if(id){
   opts.method='POST';opts.headers={'Content-Type':'application/json','Authorization':'Bearer '+byId('teamKey').value};
   opts.body=JSON.stringify({id,state});
  }
  const res=await fetch(checksEndpoint,opts);
  if(!res.ok)throw Error(res.status===403?'Check the volunteer key.':'Team service unavailable.');
  reports=await res.json();
  byId('sync').textContent=id?'Team check saved.':'';
 }catch(e){byId('sync').textContent=(id?'Not saved. ':'Refresh failed. ')+e.message;}
 finally{syncBusy=false;rows();refreshBadges();}
}
const selectedRun=new Set(pantries.map(p=>p.id));
function latest(i){
 const r=reports[i];return r && colors[r.state] && r.at<=Date.now() && Date.now()-r.at<ttl ? r:null;
}
function checkText(i){
 const r=latest(i);
 return r?states[r.state]+' · '+new Date(r.at).toLocaleString([], {weekday:'short',hour:'numeric',minute:'2-digit'}):states.unknown;
}
function refreshBadges(){
 pantries.forEach(p=>{
  const m=markers.get(String(p.id))?.getElement(), r=latest(p.id);
  if(m){
   m.classList.toggle('has-check',!!r);
   if(r)m.style.setProperty('--dot',colors[r.state]);
  }
  const el=document.querySelector('[data-check="'+p.id+'"]');
  if(el)el.textContent=r?(shared?'Team check · ':'Your check · ')+checkText(p.id):'';
  const row=document.querySelector('#places [data-key="'+p.id+'"] .row span:last-child');
  if(row){
   row.querySelector('.recent')?.remove();
   if(r){const n=document.createElement('small');n.className='recent';n.textContent=(shared?'Team':'Local')+' · '+checkText(p.id);row.append(n);}
  }
 });
}
function saveCheck(id,state){
 if(shared)return syncChecks(id,state);
 if(state==='unknown')delete reports[id];else reports[id]={state,at:Date.now()};
 try{localStorage.setItem(logKey,JSON.stringify(reports));}catch{persistent=false;}
 rows();refreshBadges();
}
function rows(){
 if(!shared&&!persistent)byId('privacy').textContent='Storage unavailable. Checks last only until you close or reload this page, up to 24 hours.';
 const holder=byId('reports');holder.replaceChildren();
 for(const p of pantries){
  const row=document.createElement('div');row.className='report';row.id='check-'+p.id;
  row.innerHTML=`<label><input type="checkbox" ${selectedRun.has(p.id)?'checked':''}><div>${p.id}. ${p.name}<span>${checkText(p.id)}</span></div></label>`;
  const box=row.querySelector('input');
  box.onchange=()=>{if(box.checked)selectedRun.add(p.id);else selectedRun.delete(p.id);route();};
  const sel=document.createElement('select');
  sel.setAttribute('aria-label','Cabinet condition at '+p.name);
  for(const [value,title] of Object.entries(states))sel.add(new Option(title,value));
  sel.value=latest(p.id)?.state||'unknown';sel.className=sel.value;
  sel.onchange=()=>{saveCheck(p.id,sel.value);byId(row.id).querySelector('select').focus({preventScroll:true});};
  row.append(sel);holder.append(row);
 }
 route();
}
function route(){
 const start=byId('start'),first=start.value;
 start.replaceChildren(new Option('Choose shortest order',''),...[...selectedRun].sort().map(i=>new Option(i+'. '+pantries[i-1].name,i)));
 if(selectedRun.has(Number(first)))start.value=first;
 if(!selectedRun.size){byId('route').textContent='Choose at least one cabinet.';return;}
 let best=Infinity,order=[];
 function visit(path,remaining,cost){
  if(cost>=best)return;
  if(!remaining.length){best=cost;order=path;return;}
  for(const id of remaining){
   if(!path.length&&start.value&&id!==Number(start.value))continue;
   visit(path.concat(id),remaining.filter(x=>x!==id),cost+(path.length?roadMeters[path.at(-1)-1][id-1]:0));
  }
 }
 visit([],[...selectedRun],0);
 const point=id=>sites[id-1].point.join(',');
 const links=[];
 for(let i=0;i<order.length-1;i+=4){
  const stops=order.slice(i,i+5);
  const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+point(stops[0])+'&destination='+point(stops.at(-1))+(stops.length>2?'&waypoints='+encodeURIComponent(stops.slice(1,-1).map(point).join('|')):'');
  links.push(`<a href="${url}" target="_blank" rel="noopener">Drive visits ${i+1}–${i+stops.length}</a>`);
 }
 byId('route').innerHTML=`<p><b>${order.length} ${order.length===1?'stop':'stops'} · ${(best/1609.344).toFixed(1)} mi between visits</b></p>
  <ol>${order.map(id=>`<li><b>${pantries[id-1].name}</b><small>${pantries[id-1].addr} · ${checkText(id)}</small></li>`).join('')}</ol>
  <a href="${directions(sites[order[0]-1])}" target="_blank" rel="noopener">Get to first stop</a> ${links.join('')}`;
}
byId('start').onchange=route;
byId('allStops').onclick=()=>{pantries.forEach(p=>selectedRun.add(p.id));rows();};
byId('urgent').onclick=()=>{selectedRun.clear();pantries.forEach(p=>{if(['low','empty','repair'].includes(latest(p.id)?.state))selectedRun.add(p.id);});rows();};
byId('printRun').onclick=()=>window.print();
byId('export').onclick=()=>{
 const lines=['site_id,site,condition,checked_at_utc',...pantries.map(p=>[p.id,p.name,latest(p.id)?.state||'unknown',latest(p.id)?new Date(latest(p.id).at).toISOString():''].join(','))];
 const a=document.createElement('a');a.download='cabinet-checks.csv';a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
function showPane(id){
 for(const btn of document.querySelectorAll('.pages button')){
  const active=btn.dataset.pane===id;btn.setAttribute('aria-pressed',active);byId(btn.dataset.pane).hidden=!active;
 }
 document.body.classList.toggle('print-run',id==='crew');
 if(id==='impact')openPlanner();
 if(id==='crew')rows();
 if(id==='finder'&&map){fit();refreshBadges();}
}
function handleLink(){
 const hash=location.hash.slice(1);
 if(/^check-[1-7]$/.test(hash)){
  showPane('crew');const el=byId(hash);el.classList.add('flash');el.scrollIntoView({block:'center'});el.querySelector('select').focus({preventScroll:true});
 }else if(['finder','impact','crew','resources'].includes(hash)){showPane(hash);if(hash==='impact'||hash==='resources')document.querySelector('.pages').scrollIntoView({block:'start'});}
 else if(/^site-[1-7]$/.test(hash)){showPane('finder');changeMode(false);selectSite(sites[Number(hash.at(-1))-1],'pin');}
}
for(const btn of document.querySelectorAll('.pages button'))btn.onclick=()=>{
 const id=btn.dataset.pane;
 try{history.replaceState(null,'','#'+id);}catch{}
 showPane(id);
};
addEventListener('hashchange',handleLink);
addEventListener('storage',e=>{if(!shared&&e.key===logKey){reports=JSON.parse(e.newValue||'{}');rows();refreshBadges();}});
setInterval(()=>{refreshBadges();if(!byId('crew').hidden&&!byId('reports').contains(document.activeElement))rows();},60000);
refreshBadges();handleLink();
if(shared){syncChecks();setInterval(()=>{if(!document.hidden&&!byId('reports').contains(document.activeElement))syncChecks();},60000);}
