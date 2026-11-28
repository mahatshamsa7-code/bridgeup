const $=s=>document.querySelector(s);
const BASE=location.port==='3000'?'':'http://localhost:3000';
const api=(p,o={})=>fetch(BASE+'/'+p,{headers:{'Content-Type':'application/json'},...o}).then(r=>r.json());
const send=(p,m,b)=>api(p,{method:m,body:JSON.stringify(b)});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const chips=(a,c='')=>a.map(x=>`<span class="chip ${c}">${esc(x)}</span>`).join('');
const STAGES=['Applied','Shortlisted','Interview','Placed'];
const REQ=['Requested','Accepted','Session completed'];
let D={},me=null,tab='matches';


const overlap=(mine,need)=>{const m=mine.map(x=>x.toLowerCase());return need.filter(x=>m.includes(x.toLowerCase()))};
const match=(c,need)=>{const got=overlap(c.skills,need);return{pct:Math.round(got.length/need.length*100),got,gap:need.filter(x=>!got.includes(x))}};
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2200)};

async function load(){
  const [candidates,opportunities,mentors,applications,mentorRequests]=await Promise.all(['candidates','opportunities','mentors','applications','mentorRequests'].map(p=>api(p)));
  D={candidates,opportunities,mentors,applications,mentorRequests};
  me=D.candidates.find(c=>c.id===(me&&me.id))||D.candidates[0];
  $('#who').innerHTML=D.candidates.map(c=>`<option value="${c.id}" ${c.id===me.id?'selected':''}>${esc(c.name)}</option>`).join('');
  $('#profile').innerHTML=`<h2>${esc(me.name)}</h2><div class="meta">${esc(me.profession)} from ${esc(me.country)}. Speaks ${esc(me.languages.join(', '))}. Aiming for: <b>${esc(me.target)}</b></div><div class="chips" style="margin-top:8px">${chips(me.skills)}</div>`;
  render();
}

function render(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===tab));
  $('#view').innerHTML=({matches:vOpps,mentors:vMentors,progress:vProgress,impact:vImpact})[tab]();
}

function vOpps(){
  return D.opportunities.map(o=>({o,m:match(me,o.skills)})).sort((a,b)=>b.m.pct-a.m.pct).map(({o,m})=>{
    const done=D.applications.some(a=>a.candidateId===me.id&&a.oppId===o.id);
    return `<article class="card"><h3>${esc(o.title)}</h3><div class="meta">${esc(o.org)} | ${esc(o.type)} | ${esc(o.mode)} | ${o.weeks} weeks | ${esc(o.stipend)}</div>
    <div><b>${m.pct}% skills match</b><div class="bar"><i style="width:${m.pct}%"></i></div></div>
    <div class="chips">${chips(m.got)}${chips(m.gap,'gap')}</div>
    ${m.gap.length?`<div class="meta">Yellow skills are gaps. The employer trains on the job or you can bridge them with a short course.</div>`:''}
    <button data-apply="${o.id}" ${done?'disabled':''}>${done?'Applied':'Apply with my profile'}</button></article>`}).join('');
}

function vMentors(){
  return D.mentors.map(x=>({x,m:match(me,x.expertise)})).sort((a,b)=>b.m.pct-a.m.pct).map(({x,m})=>{
    const done=D.mentorRequests.some(r=>r.candidateId===me.id&&r.mentorId===x.id);
    return `<article class="card"><h3>${esc(x.name)}</h3><div class="meta">${esc(x.role)}, ${esc(x.org)} | ${esc(x.availability)}</div>
    <div><b>${m.pct}% shared skills</b><div class="bar"><i style="width:${m.pct}%"></i></div></div>
    <div class="chips">${chips(x.expertise)}</div>
    <button data-mentor="${x.id}" ${done?'disabled':''}>${done?'Request sent':'Request a session'}</button></article>`}).join('');
}

function stepper(list,i){return `<div class="steps">${list.map((s,k)=>`<span class="${k<=i?'done':''}">${s}</span>`).join('')}</div>`}
function vProgress(){
  const apps=D.applications.filter(a=>a.candidateId===me.id),reqs=D.mentorRequests.filter(r=>r.candidateId===me.id);
  if(!apps.length&&!reqs.length)return `<p class="empty">Nothing yet. Apply to an opportunity or request a mentor session to start your pathway.</p>`;
  const A=apps.map(a=>{const o=D.opportunities.find(x=>x.id===a.oppId);return `<article class="card wide"><h3>${esc(o.title)}</h3><div class="meta">${esc(o.org)}</div>${stepper(STAGES,a.stage)}
    ${a.stage<3?`<button data-adv="${a.id}">Simulate employer update</button>`:'<b style="color:var(--ok)">Placed. Local experience gained.</b>'}</article>`}).join('');
  const R=reqs.map(r=>{const m=D.mentors.find(x=>x.id===r.mentorId);return `<article class="card wide"><h3>Mentoring with ${esc(m.name)}</h3><div class="meta">${esc(m.role)}, ${esc(m.org)}</div>${stepper(REQ,r.stage)}
    ${r.stage<2?`<button data-radv="${r.id}">Simulate mentor update</button>`:''}</article>`}).join('');
  return A+R;
}

function vImpact(){
  const placed=D.applications.filter(a=>a.stage===3).length,done=D.mentorRequests.filter(r=>r.stage===2).length;
  const best=D.candidates.map(c=>Math.max(...D.opportunities.map(o=>match(c,o.skills).pct)));
  const avg=Math.round(best.reduce((a,b)=>a+b,0)/best.length);
  const gaps={};
  D.candidates.forEach(c=>D.opportunities.forEach(o=>{if(match(c,o.skills).pct>=50)match(c,o.skills).gap.forEach(g=>gaps[g]=(gaps[g]||0)+1)}));
  const top=Object.entries(gaps).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const S=(n,l)=>`<div class="stat"><b>${n}</b>${l}</div>`;
  return `<div class="stats">${S(D.candidates.length,'Skilled refugees registered')}${S(D.opportunities.length,'Open opportunities')}${S(D.applications.length,'Applications')}${S(placed,'Placements')}${S(done,'Mentoring sessions done')}${S(avg+'%','Average best-match score')}</div>
  <article class="card wide"><h3>Skill gaps to fund as bridging courses</h3><div class="meta">Missing skills most often blocking candidates who already match 50% or more of a role. Partners can sponsor these.</div>
  ${top.length?top.map(([g,n])=>`<div>${esc(g)}: ${n} candidate-role pairs<div class="bar"><i style="width:${n/top[0][1]*100}%;background:var(--warm)"></i></div></div>`).join(''):'<p class="meta">No gaps found.</p>'}</article>`;
}

document.addEventListener('click',async e=>{
  const d=e.target.dataset;
  if(d.t){tab=d.t;return render()}
  if(d.apply){await send('applications','POST',{candidateId:me.id,oppId:+d.apply,stage:0});toast('Application sent')}
  else if(d.mentor){await send('mentorRequests','POST',{candidateId:me.id,mentorId:+d.mentor,stage:0});toast('Session requested')}
  else if(d.adv){const a=D.applications.find(x=>x.id==d.adv);await send('applications/'+a.id,'PATCH',{stage:a.stage+1});toast('Status updated: '+STAGES[a.stage+1])}
  else if(d.radv){const r=D.mentorRequests.find(x=>x.id==d.radv);await send('mentorRequests/'+r.id,'PATCH',{stage:r.stage+1});toast('Status updated: '+REQ[r.stage+1])}
  else return;
  load();
});
$('#who').onchange=e=>{me=D.candidates.find(c=>c.id==e.target.value);load()};
$('#newBtn').onclick=()=>$('#dlg').showModal();
$('#cancel').onclick=()=>$('#dlg').close();
$('#form').onsubmit=async e=>{
  const f=Object.fromEntries(new FormData(e.target)),list=s=>s.split(',').map(x=>x.trim()).filter(Boolean);
  const c=await send('candidates','POST',{...f,skills:list(f.skills),languages:list(f.languages)});
  me={id:c.id};e.target.reset();toast('Profile created');tab='matches';load();
};
load().catch(()=>{$('#view').innerHTML='<p class="empty">Cannot reach the server. Run <b>npm start</b> and open http://localhost:3000</p>'});
