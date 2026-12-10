/* eslint-disable no-unused-vars, no-empty */
export function initTeacherPlanner(root, options = {}){
const loadDoc=options.load??((key)=>localStorage.getItem(key));
const saveDoc=options.save??((key,value)=>localStorage.setItem(key,value));
const K='gg-planner-v1',DAYS=['Mon','Tue','Wed','Thu','Fri'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const monday=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());return addDays(x,-((x.getDay()+6)%7))};
const toMin=t=>{const[h,m]=String(t||'0:0').split(':').map(Number);return h*60+(m||0)};
const fmt=t=>{const m=toMin(t),h=Math.floor(m/60);return (h>12?h-12:h)+':'+pad(m%60)};
const uid=()=>Math.random().toString(36).slice(2,9);
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:'';
const dlabel=d=>d.getDate()+' '+MON[d.getMonth()];

function seed(){
  const S={v:1,term:'Term 4 2026',start:'2026-10-12',nweeks:10,
  slots:[
   {id:'mr',s:'09:15',e:'09:45',k:'lesson',l:'Morning Routine',d:'Morning Routine'},
   {id:'ph',s:'09:45',e:'10:45',k:'lesson',l:'Phonics',d:'Phonics'},
   {id:'op',s:'10:45',e:'11:15',k:'lesson',l:'Open',d:''},
   {id:'rc',s:'11:15',e:'11:35',k:'break',l:'Recess',d:''},
   {id:'m1',s:'11:35',e:'12:35',k:'lesson',l:'Middle 1',d:''},
   {id:'m2',s:'12:35',e:'13:20',k:'lesson',l:'Middle 2',d:''},
   {id:'et',s:'13:20',e:'13:35',k:'break',l:'Eating time',d:''},
   {id:'l1',s:'13:35',e:'13:55',k:'break',l:'Lunch 1',d:''},
   {id:'l2',s:'13:55',e:'14:15',k:'break',l:'Lunch 2',d:''},
   {id:'af',s:'14:15',e:'15:00',k:'lesson',l:'Afternoon',d:''},
   {id:'ed',s:'15:00',e:'15:15',k:'break',l:'Pack up / end of day',d:''}],
  subjects:[['Morning Routine','#f2a541'],['Phonics','#e4572e'],['Writing','#3a86ff'],['Reading','#5e60ce'],['Handwriting','#8d99ae'],['Maths','#2a9d8f'],['Science','#6a994e'],['HSIE','#bc6c25'],['CAPA','#d63384'],['PE','#ff7b00'],['PDH','#c9184a'],['APSMO','#118ab2'],['Assembly','#495057'],['RFF','#adb5bd'],['Other','#868e96']].map(([n,c])=>({n,c})),
  weeks:{},todos:[],
  links:[{s:'Maths',t:'EAST — sequence, slides, ETPs',u:''},{s:'Morning Routine',t:'Morning Routine',u:''},{s:'Writing',t:'A Losing Tale — adapted slides',u:''},{s:'CAPA',t:'Visual Arts (Drive)',u:''},{s:'APSMO',t:'APSMO members',u:'https://members.apsmo.edu.au/mq-home/'},{s:'Handwriting',t:'Writing & typing — lines',u:''}]};
  const c=(s,n,u)=>({s,n:n||'',u:u||''});
  S.weeks['2026-12-07']={ev:['Band demo day 12pm (Y2, KC)','Fun day — wear Xmas clothes','','Presentation day','PDP meeting with Jackie'],c:{
   '0-ph':c('Phonics','All in revision / Y2'),'0-op':c('Writing','Poetry'),'0-m1':c('Maths','Revision booklets'),'0-m2':c('APSMO'),'0-af':c('PE','T-ball'),
   '1-ph':c('Other','Zing Activ! 10:15–11:15'),'1-op':c('Other'),'1-m1':c('Other','Movie — take photos'),'1-m2':c('Other','Movie'),'1-af':c('Other','Fun activities'),
   '2-ph':c('Phonics','10:15 RFF (revision booklets)'),'2-op':c('Writing','Poetry'),'2-m1':c('Assembly','Practice until 12:05 (KCs)'),'2-m2':c('Handwriting'),'2-af':c('CAPA','PVA craft'),
   '3-ph':c('Phonics','10:15 RFF (revision booklets)'),'3-op':c('Handwriting','Booklets'),'3-m1':c('Writing','Poetry'),'3-m2':c('Maths','Games'),'3-af':c('CAPA','Christmas craft'),
   '4-ph':c('Phonics','Revision'),'4-op':c('Writing','Poetry'),'4-m1':c('Maths','Games'),'4-af':c('Other','Free play')}};
  S.todos=[{id:uid(),t:'Bring carrot cake — volunteer morning tea',w:'2026-12-07',day:0,done:false,u:''},
   {id:uid(),t:'PVA glue + craft supplies',w:'2026-12-07',day:2,done:false,u:''},
   {id:uid(),t:'Prep for PDP meeting',w:'2026-12-07',day:4,done:false,u:''},
   {id:uid(),t:'Download software on personal laptop',w:'2026-11-30',day:null,done:false,u:''},
   {id:uid(),t:'Upload everything to SB',w:'G',day:null,done:false,u:''}];
  return S;
}
let S;try{S=JSON.parse(loadDoc(K))}catch(e){}
if(!S||!S.slots)S=seed();
if(!S.v||S.v<2){S.v=2;S.duties=S.duties||{};for(const s of S.slots)if(['rc','l1','l2'].includes(s.id))s.k='duty';
  if(!S.slots.some(s=>s.id==='bs'))S.slots.push({id:'bs',s:'08:45',e:'09:15',k:'duty',l:'Before school',d:''})}
if(S.v<3){S.v=3;S.subjects=S.subjects.filter(x=>x.n!=='TRP');S.links=S.links.filter(x=>x.s!=='TRP')}
let tmr;const saved=root.querySelector('#saved');
function save(){try{saveDoc(K,JSON.stringify(S));saved.textContent='Saved'}catch(e){saved.textContent='Not saved (storage off)'}clearTimeout(tmr);tmr=setTimeout(()=>saved.textContent='',1500)}

const now0=new Date();
let cur=monday(now0.getDay()===0||now0.getDay()===6?addDays(now0,2):now0);
let selDay=now0.getDay()%6===0?0:now0.getDay()-1;
let armed=null;

const col=n=>(S.subjects.find(x=>x.n.toLowerCase()===String(n||'').toLowerCase())||{}).c||'';
const wk=m=>S.weeks[iso(m)];
const cell=(m,d,sl)=>(wk(m)?.c?.[d+'-'+sl.id])||{s:sl.d,n:'',u:''};
const duty=(m,d,s)=>{const k=d+'-'+s.id,w=wk(m)?.c?.[k];if(w&&'duty' in w)return w.duty?{t:w.duty,std:false}:null;const st=S.duties?.[k];return st?{t:st,std:true}:null};
const meetings=(m,d)=>{const k=iso(m),w=wk(m),sk=w?.skip||[];
  return [...(w?.mt||[]).filter(x=>x.d===d).map(x=>({...x,std:false})),...(S.meet||[]).filter(x=>x.d===d&&x.from<=k&&(!x.to||k<x.to)&&!sk.includes(x.id)).map(x=>({...x,std:true}))].sort((a,b)=>toMin(a.t)-toMin(b.t))};
const firstStart=()=>Math.min(...S.slots.map(s=>toMin(s.s)));
const isBefore=x=>toMin(x.t)<Math.max(firstStart(),toMin('09:15'))||toMin(x.t)<toMin('12:00');
const termWeek=m=>{const n=Math.round((m-parse(S.start))/6048e5)+1;return n>=1&&n<=S.nweeks?n:null};
const weekTitle=m=>{const n=termWeek(m);return n?'Week '+n:'Holidays / outside term'};
const ensure=m=>S.weeks[iso(m)]||(S.weeks[iso(m)]={ev:['','','','',''],c:{}});
const slotsSorted=()=>[...S.slots].sort((a,b)=>toMin(a.s)-toMin(b.s));

function todoHTML(m,opts={}){
  const k=iso(m),T=S.todos;
  const li=t=>`<li class="${t.done?'done':''}"><input type="checkbox" data-act="tick" data-id="${t.id}" ${t.done?'checked':''} aria-label="Done"><span class="tx">${safeUrl(t.u)?`<a href="${esc(t.u)}" target="_blank" rel="noopener">${esc(t.t)}</a>`:esc(t.t)}${t.day!=null&&t.w!=='G'?`<span class="tag">${DAYS[t.day]}</span>`:''}${t.w!==k&&t.w!=='G'?`<span class="tag">from ${dlabel(parse(t.w))}</span>`:''}</span><button class="x" data-act="deltodo" data-id="${t.id}" aria-label="Delete">×</button></li>`;
  const grp=(h,a)=>a.length?`<h4>${h}</h4><ul class="todo">${a.map(li).join('')}</ul>`:'';
  const carried=T.filter(t=>t.w!=='G'&&t.w<k&&!t.done);
  const thisw=T.filter(t=>t.w===k).sort((a,b)=>(a.day??9)-(b.day??9));
  const gen=T.filter(t=>t.w==='G');
  return `${grp('Carried over',carried)}${grp(opts.label||'This week',thisw)}${grp('General / ongoing',gen)}
  ${!carried.length&&!thisw.length&&!gen.length?'<p class="hint">Nothing yet.</p>':''}
  <form class="add" data-form="todo"><input name="t" placeholder="Add a to-do…" aria-label="New to-do" required><button class="pri">Add</button>
  <div class="more"><select name="w" aria-label="Where"><option value="wk">This week</option><option value="G">General</option></select><select name="day" aria-label="Day"><option value="">Any day</option>${DAYS.map((d,i)=>`<option value="${i}">${d}</option>`).join('')}</select></div>
  <input name="u" type="url" placeholder="Link (optional)" aria-label="Link" style="grid-column:1/-1"></form>`;
}
function linksHTML(){return `<ul class="todo links">${S.links.map(l=>`<li><span class="tx"><span class="tag" style="background:color-mix(in srgb,${col(l.s)||'#888'} 22%,var(--bg));margin:0 6px 0 0">${esc(l.s)}</span>${safeUrl(l.u)?`<a href="${esc(l.u)}" target="_blank" rel="noopener">${esc(l.t)}</a>`:`${esc(l.t)} <span class="hint">— add link in Setup</span>`}</span></li>`).join('')}</ul>`}
function hoursHTML(m){
  const h={};for(const sl of S.slots){if(sl.k!=='lesson')continue;const du=(toMin(sl.e)-toMin(sl.s))/60;for(let d=0;d<5;d++){const s=cell(m,d,sl).s;if(s)h[s]=(h[s]||0)+du}}
  const a=Object.entries(h).sort((x,y)=>y[1]-x[1]),mx=a[0]?.[1]||1;
  return a.length?`<div class="hrs">${a.map(([n,v])=>`<div style="--c:${col(n)||'#999'}"><span>${esc(n)}</span><span><i style="width:${v/mx*100}%"></i></span><span>${v.toFixed(2).replace(/\.?0+$/,'')}h</span></div>`).join('')}</div>`:'<p class="hint">Fill in lessons to see hours.</p>';
}

function renderWeek(){
  const sl=slotsSorted(),w=wk(cur)||{ev:['','','','',''],c:{}},today=iso(now0);
  let g=`<div class="t tb">${termWeek(cur)?'Wk '+termWeek(cur):''}</div>`;
  for(let d=0;d<5;d++){const dt=addDays(cur,d);g+=`<div class="h c d${d} ${iso(dt)===today?'today':''}"><b>${DAYS[d]} ${dlabel(dt)}</b><input data-ev="${d}" value="${esc(w.ev[d])}" placeholder="Events / reminders" aria-label="${DAYS[d]} events"><button class="mbtn" data-act="addmeet" data-d="${d}">+ meeting</button></div>`}
  const mrow=(pre)=>{const per=[0,1,2,3,4].map(d=>meetings(cur,d).filter(x=>isBefore(x)===pre));if(!per.some(a=>a.length))return '';
    return `<div class="t tb" style="font-size:13px;white-space:normal">${pre?'Before school':'After school'}</div>`+per.map((a,d)=>`<div class="mcell c d${d}">${a.map(x=>`<button class="mchip" data-meet="${x.id}" data-d="${d}"><b>${fmt(x.t)}</b>${esc(x.ti)}${x.std?' ↻':''}</button>`).join('')}</div>`).join('')};
  g+=mrow(true);
  for(const s of sl){
    if(s.k==='duty'){g+=`<div class="t tb" style="padding:5px 8px;font-size:13px">${fmt(s.s)}</div>`;for(let d=0;d<5;d++){const du=duty(cur,d,s);g+=`<div class="dcell c d${d} ${du?'on':''}" role="button" tabindex="0" data-duty="${d}|${s.id}" aria-label="${DAYS[d]} ${esc(s.l)} duty">${du?`<b>Duty</b><span>${esc(s.l)}: ${esc(du.t)}</span>`:`<span>${esc(s.l)}</span><span class="add">+ duty</span>`}</div>`}continue}
    if(s.k==='break'){g+=`<div class="t tb" style="padding:4px 8px;font-size:13px">${fmt(s.s)}</div><div class="br">${esc(s.l)}</div>`;continue}
    const mh=Math.max(56,(toMin(s.e)-toMin(s.s))*1.25);
    g+=`<div class="t" style="min-height:${mh}px">${fmt(s.s)}</div>`;
    for(let d=0;d<5;d++){const c=cell(cur,d,s),u=safeUrl(c.u);
      g+=`<div class="cell c d${d}" role="button" tabindex="0" data-cell="${d}|${s.id}" style="--c:${col(c.s)||'transparent'}">${c.s?`<span class="sub">${esc(c.s)}</span>`:'<span class="empty">+ add</span>'}${c.n?`<span class="note">${esc(c.n)}</span>`:''}${u?`<a href="${esc(u)}" target="_blank" rel="noopener">Open lesson ↗</a>`:''}</div>`}
  }
  g+=mrow(false);
  return `<div class="bar"><h2>${weekTitle(cur)}<small>${dlabel(cur)} – ${dlabel(addDays(cur,4))}</small></h2>
   <button data-act="prev" aria-label="Previous week">←</button><button data-act="this">This week</button><button data-act="next" aria-label="Next week">→</button>
   <button data-act="copy">${armed==='copy'?'Click again: overwrite with last week':'Copy last week'}</button><button data-act="clear">${armed==='clear'?'Click again to clear':'Clear week'}</button></div>
  <div class="layout"><div><div class="daytabs">${DAYS.map((d,i)=>`<button data-act="day" data-d="${i}" aria-pressed="${i===selDay}">${d}</button>`).join('')}</div>
   <div class="grid" data-day="${selDay}">${g}</div><p class="hint">Click any lesson to set the subject, notes and link. Events typed under each day save automatically.</p></div>
  <div class="side"><section><h3>To do</h3>${todoHTML(cur)}</section><section><h3>Units &amp; links</h3>${linksHTML()}</section><section><h3>Hours this week</h3>${hoursHTML(cur)}</section></div></div>`;
}

function renderToday(){
  const d0=now0.getDay(),weekend=d0===0||d0===6,dt=weekend?monday(addDays(now0,2)):new Date(now0.getFullYear(),now0.getMonth(),now0.getDate());
  const m=monday(dt),di=(dt.getDay()+6)%7,nm=now0.getHours()*60+now0.getMinutes(),w=wk(m);
  const rows=slotsSorted().map(s=>{
    const st=toMin(s.s),en=toMin(s.e),live=!weekend&&nm>=st&&nm<en,past=!weekend&&nm>=en;
    if(s.k==='duty'){const du=duty(m,di,s);if(du)return `<div class="slot dut ${live?'now':''} ${past?'past':''}"><div class="tm">${fmt(s.s)}<small>to ${fmt(s.e)}</small></div><div class="bd"><b>On duty — ${esc(s.l)}</b><div class="note">${esc(du.t)}</div></div></div>`}
    if(s.k!=='lesson')return `<div class="slot brk ${live?'now':''} ${past?'past':''}"><div class="tm">${fmt(s.s)}</div><div>${esc(s.l)}</div></div>`;
    const c=cell(m,di,s),u=safeUrl(c.u);
    return `<div class="slot ${live?'now':''} ${past?'past':''}"><div class="tm">${fmt(s.s)}<small>to ${fmt(s.e)}</small></div><div class="bd" style="--c:${col(c.s)||'var(--line)'}"><b>${esc(c.s||'Not planned yet')}</b>${c.n?`<div class="note">${esc(c.n)}</div>`:''}${u?`<a class="big" href="${esc(u)}" target="_blank" rel="noopener">Open lesson ↗</a>`:''}</div></div>`}).join('');
  const ms=meetings(m,di),mr=x=>`<div class="slot mt"><div class="tm">${fmt(x.t)}</div><div class="bd"><b>${esc(x.ti)}</b>${x.n?`<div class="note">${esc(x.n)}</div>`:''}</div></div>`;
  const rowsAll=ms.filter(isBefore).map(mr).join('')+rows+ms.filter(x=>!isBefore(x)).map(mr).join('');
  const ev=w?.ev?.[di];
  return `<div class="bar"><h2>${weekend?'Monday':'Today'}<small>${DAYS[di]} ${dlabel(dt)} · ${weekTitle(m)}</small></h2><a class="big" href="#week" style="margin:0">Plan the week</a></div>
  <div class="layout"><div class="today">${ev?`<div class="ev-note">${esc(ev)}</div>`:''}${rowsAll}</div>
  <div class="side"><section><h3>To do</h3>${todoHTML(m)}</section><section><h3>Units &amp; links</h3>${linksHTML()}</section></div></div>`;
}

function renderSetup(){
  return `<div class="setup"><div class="bar"><h2>Setup</h2></div>
  <section><h3>Term</h3><p class="hint">Week numbers count from the Monday of Week 1.</p>
   <div class="rows" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))"><label>Term name<br><input data-set="term" value="${esc(S.term)}"></label><label>Week 1 Monday<br><input type="date" data-set="start" value="${esc(S.start)}"></label><label>Weeks in term<br><input type="number" min="1" max="12" data-set="nweeks" value="${S.nweeks}"></label></div></section>
  <section><h3>Bell times</h3><p class="hint">Change these once and every week follows. "Break + duty" lets you add playground duties to that break. "Default subject" pre-fills that slot every day (e.g. Morning Routine) — you can still override a single day.</p>
   <div class="rows">${slotsSorted().map(s=>`<div class="srow" data-slot="${s.id}"><input type="time" data-f="s" value="${s.s}" aria-label="Start"><input type="time" data-f="e" value="${s.e}" aria-label="End"><input data-f="l" value="${esc(s.l)}" aria-label="Name"><select data-f="k" aria-label="Type"><option value="lesson" ${s.k==='lesson'?'selected':''}>Lesson</option><option value="break" ${s.k==='break'?'selected':''}>Break</option><option value="duty" ${s.k==='duty'?'selected':''}>Break + duty</option></select><input data-f="d" value="${esc(s.d)}" list="sublist" placeholder="Default subject" aria-label="Default subject"><button class="x" data-act="delslot" data-id="${s.id}" aria-label="Remove">×</button></div>`).join('')}</div>
   <p><button data-act="addslot">+ Add a time slot</button></p></section>
  <section><h3>Subjects &amp; colours</h3><div class="rows">${S.subjects.map((s,i)=>`<div class="subrow"><input type="color" data-sub="${i}" data-f="c" value="${esc(s.c)}" aria-label="Colour"><input data-sub="${i}" data-f="n" value="${esc(s.n)}" aria-label="Subject"><button class="x" data-act="delsub" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}</div><p><button data-act="addsub">+ Add a subject</button></p></section>
  <section><h3>Units &amp; links</h3><div class="rows">${S.links.map((l,i)=>`<div class="srow" style="grid-template-columns:160px minmax(0,1fr) minmax(0,1.3fr) 44px"><input data-link="${i}" data-f="s" value="${esc(l.s)}" list="sublist" aria-label="Subject"><input data-link="${i}" data-f="t" value="${esc(l.t)}" aria-label="Title"><input data-link="${i}" data-f="u" type="url" value="${esc(l.u)}" placeholder="https://…" aria-label="URL"><button class="x" data-act="dellink" data-i="${i}" aria-label="Remove">×</button></div>`).join('')}</div><p><button data-act="addlink">+ Add a link</button></p></section>
  <section><h3>Backup &amp; move to another device</h3><p class="hint">Your plans are saved in this browser only. Copy or download a backup now and then, and paste it here to load it on another computer. Keep student names out of this planner — use initials.</p>
   <p style="display:flex;gap:8px;flex-wrap:wrap"><button data-act="dl">Download backup</button><button data-act="cp">Copy backup</button><button data-act="ld">Load pasted backup</button><button data-act="reset">${armed==='reset'?'Click again: erase everything':'Start fresh'}</button></p>
   <textarea class="json" id="json" placeholder="Paste a backup here, then press Load pasted backup"></textarea><p class="hint" id="bmsg"></p></section></div>`;
}

const app=root.querySelector('#app');
function render(){
  const v=['today','week','setup'].includes(location.hash.slice(1))?location.hash.slice(1):'week';
  root.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#'+v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  root.querySelector('#sub').textContent=S.term;
  root.querySelector('#sublist').innerHTML=S.subjects.map(s=>`<option value="${esc(s.n)}">`).join('');
  app.innerHTML=v==='today'?renderToday():v==='setup'?renderSetup():renderWeek();
}
const onHashChange=()=>{armed=null;render()};window.addEventListener('hashchange',onHashChange);

const dlg=root.querySelector('#dlg'),fs=root.querySelector('#fs'),fn=root.querySelector('#fn'),fu=root.querySelector('#fu'),fall=root.querySelector('#fall');
let editing=null;const frep=root.querySelector('#frep');
function mode(isDuty){root.querySelector('#lessonOnly').hidden=isDuty;root.querySelector('#lrep').hidden=!isDuty;root.querySelector('#lfs').textContent=isDuty?'Duty (area / role)':'Subject';fs.placeholder=isDuty?'e.g. Top playground':'';fs.setAttribute('list',isDuty?'':'sublist')}
function openDuty(d,id){const s=S.slots.find(x=>x.id===id),du=duty(cur,d,s);editing={d,id,duty:true};mode(true);
  root.querySelector('#dttl').textContent=`${DAYS[d]} ${dlabel(addDays(cur,d))} · ${s.l} duty`;fs.value=du?.t||'';fall.checked=false;frep.checked=!!(du?.std)||!du;
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}fs.focus()}
function openCell(d,id){const s=S.slots.find(x=>x.id===id),c=cell(cur,d,s);editing={d,id};mode(false);
  root.querySelector('#dttl').textContent=`${DAYS[d]} ${dlabel(addDays(cur,d))} · ${fmt(s.s)} ${s.l}`;fs.value=c.s;fn.value=c.n;fu.value=c.u;fall.checked=false;
  try{dlg.showModal()}catch(e){dlg.setAttribute('open','')}fs.focus()}
function closeDlg(){try{dlg.close()}catch(e){dlg.removeAttribute('open')}}
function putDuty(t){const days=fall.checked?[0,1,2,3,4]:[editing.d];S.duties=S.duties||{};
  for(const d of days){const k=d+'-'+editing.id;
    if(frep.checked){if(t)S.duties[k]=t;else delete S.duties[k];for(const wkk in S.weeks){const c=S.weeks[wkk].c;if(c[k]&&'duty' in c[k]&&wkk>=iso(cur))delete c[k]}}
    else ensure(cur).c[k]={duty:t}}
  save();closeDlg();render()}
function putCell(val){if(editing.duty)return putDuty(val.s);const w=ensure(cur);const days=fall.checked?[0,1,2,3,4]:[editing.d];for(const d of days)w.c[d+'-'+editing.id]=val;save();closeDlg();render()}
root.querySelector('#fsave').addEventListener('click',e=>{e.preventDefault();putCell({s:fs.value.trim(),n:fn.value.trim(),u:fu.value.trim()})});
root.querySelector('#fclear').addEventListener('click',()=>putCell({s:'',n:'',u:''}));
root.querySelector('#fcancel').addEventListener('click',closeDlg);

const md=root.querySelector('#mdlg'),mt=root.querySelector('#mt'),mti=root.querySelector('#mti'),mn=root.querySelector('#mn'),mrep=root.querySelector('#mrep');
let mEdit=null;
function openMeet(d,id){const x=id?meetings(cur,d).find(y=>y.id===id):null;mEdit={d,x};
  root.querySelector('#mttl').textContent=`${x?'Edit':'Add'} meeting · ${DAYS[d]} ${dlabel(addDays(cur,d))}`;
  mt.value=x?.t||'15:30';mti.value=x?.ti||'';mn.value=x?.n||'';mrep.checked=!!x?.std;
  root.querySelector('#mdel1').hidden=!x;root.querySelector('#mdelall').hidden=!x?.std;
  try{md.showModal()}catch(e){md.setAttribute('open','')}mti.focus()}
const mclose=()=>{try{md.close()}catch(e){md.removeAttribute('open')}render()};
function dropMeet(x,all){const w=ensure(cur);S.meet=S.meet||[];
  if(!x.std){w.mt=(w.mt||[]).filter(y=>y.id!==x.id)}
  else if(all){const s=S.meet.find(y=>y.id===x.id);if(s){if(s.from>=iso(cur))S.meet=S.meet.filter(y=>y!==s);else s.to=iso(cur)}}
  else{(w.skip=w.skip||[]).push(x.id)}}
root.querySelector('#msave').addEventListener('click',e=>{e.preventDefault();if(!mti.value.trim()||!mt.value)return;
  const {d,x}=mEdit,v={t:mt.value,ti:mti.value.trim(),n:mn.value.trim(),d},w=ensure(cur);S.meet=S.meet||[];
  if(x&&x.std&&mrep.checked){Object.assign(S.meet.find(y=>y.id===x.id),v)}
  else{if(x)dropMeet(x,false);if(mrep.checked)S.meet.push({id:uid(),from:iso(cur),...v});else(w.mt=w.mt||[]).push({id:uid(),...v})}
  save();mclose()});
root.querySelector('#mdel1').addEventListener('click',()=>{dropMeet(mEdit.x,false);save();mclose()});
root.querySelector('#mdelall').addEventListener('click',()=>{dropMeet(mEdit.x,true);save();mclose()});
root.querySelector('#mcancel').addEventListener('click',()=>{try{md.close()}catch(e){md.removeAttribute('open')}});
app.addEventListener('click',e=>{
  if(e.target.closest('a'))return;
  const mc=e.target.closest('[data-meet]');if(mc){openMeet(+mc.dataset.d,mc.dataset.meet);return}
  const dc=e.target.closest('[data-duty]');if(dc){const[d,id]=dc.dataset.duty.split('|');openDuty(+d,id);return}
  const ce=e.target.closest('[data-cell]');if(ce){const[d,id]=ce.dataset.cell.split('|');openCell(+d,id);return}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  if(a==='tick'){const t=S.todos.find(x=>x.id===b.dataset.id);if(t){t.done=b.checked;save();render()}return}
  const twice=k=>{if(armed===k){armed=null;return true}armed=k;render();return false};
  if(a!=='copy'&&a!=='clear'&&a!=='reset')armed=null;
  if(a==='prev'){cur=addDays(cur,-7)}else if(a==='next'){cur=addDays(cur,7)}else if(a==='this'){cur=monday(now0.getDay()%6===0?addDays(now0,2):now0)}
  else if(a==='day'){selDay=+b.dataset.d}
  else if(a==='addmeet'){openMeet(+b.dataset.d,null);return}
  else if(a==='copy'){if(!twice('copy'))return;const p=wk(addDays(cur,-7));ensure(cur).c=JSON.parse(JSON.stringify(p?.c||{}));save()}
  else if(a==='clear'){if(!twice('clear'))return;delete S.weeks[iso(cur)];save()}
  else if(a==='deltodo'){S.todos=S.todos.filter(x=>x.id!==b.dataset.id);save()}
  else if(a==='addslot'){const l=slotsSorted().at(-1);S.slots.push({id:uid(),s:l?l.e:'09:00',e:l?l.e:'09:30',k:'lesson',l:'New slot',d:''});save()}
  else if(a==='delslot'){S.slots=S.slots.filter(x=>x.id!==b.dataset.id);save()}
  else if(a==='addsub'){S.subjects.push({n:'New subject',c:'#999999'});save()}
  else if(a==='delsub'){S.subjects.splice(+b.dataset.i,1);save()}
  else if(a==='addlink'){S.links.push({s:'',t:'New link',u:''});save()}
  else if(a==='dellink'){S.links.splice(+b.dataset.i,1);save()}
  else if(a==='dl'){const bl=new Blob([JSON.stringify(S,null,1)],{type:'application/json'}),u=URL.createObjectURL(bl),x=document.createElement('a');x.href=u;x.download='planner-backup-'+iso(new Date())+'.json';document.body.appendChild(x);x.click();x.remove();root.querySelector('#bmsg').textContent='If nothing downloaded, use Copy backup instead.';return}
  else if(a==='cp'){const t=JSON.stringify(S);const m=root.querySelector('#bmsg');root.querySelector('#json').value=t;navigator.clipboard?.writeText(t).then(()=>m.textContent='Copied to clipboard.',()=>m.textContent='Copy blocked — the backup is in the box below; select it and copy.');return}
  else if(a==='ld'){const m=root.querySelector('#bmsg');try{const n=JSON.parse(root.querySelector('#json').value);if(!n.slots||!n.weeks)throw 0;S=n;save();render();root.querySelector('#bmsg').textContent='Backup loaded.'}catch(x){m.textContent='That doesn’t look like a planner backup.'}return}
  else if(a==='reset'){if(!twice('reset'))return;S=seed();S.weeks={};S.todos=[];save()}
  render();
});
app.addEventListener('keydown',e=>{const ce=e.target.closest('[data-cell],[data-duty]');if(ce&&(e.key==='Enter'||e.key===' ')){e.preventDefault();ce.click()}});
app.addEventListener('submit',e=>{const f=e.target;if(f.dataset.form!=='todo')return;e.preventDefault();
  const v=f.t.value.trim();if(!v)return;const curM=location.hash==='#today'?monday(now0.getDay()%6===0?addDays(now0,2):now0):cur;
  S.todos.push({id:uid(),t:v,w:f.w.value==='G'?'G':iso(curM),day:f.day.value===''?null:+f.day.value,done:false,u:f.u.value.trim()});save();render();app.querySelector('[data-form=todo] input[name=t]')?.focus()});
app.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.ev!=null){ensure(cur).ev[+t.dataset.ev]=t.value;save();return}
  if(t.dataset.set){S[t.dataset.set]=t.dataset.set==='nweeks'?Math.max(1,+t.value||10):t.value;save();render();return}
  const r=t.closest('[data-slot]');if(r){const s=S.slots.find(x=>x.id===r.dataset.slot);s[t.dataset.f]=t.value;save();if(t.dataset.f!=='l'&&t.dataset.f!=='d')render();return}
  if(t.dataset.sub!=null){S.subjects[+t.dataset.sub][t.dataset.f]=t.value;save();return}
  if(t.dataset.link!=null){S.links[+t.dataset.link][t.dataset.f]=t.value;save();return}
});
const clock=window.setInterval(()=>{if(location.hash==='#today'&&!dlg.open){const n=new Date();if(n.getMinutes()!==now0.getMinutes()){now0.setTime(n.getTime());render()}}},20000);
render();
return ()=>{clearInterval(clock);window.removeEventListener('hashchange',onHashChange)};
}