'use strict';
const ROOT='https://api.github.com/repos/reeahna/relay/contents/';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let recommendations={},records=[],projects=[],view='Needs me',filters={project:'all',status:'all',owner:'all',sort:'newest',workstream:'all'},lastError='';
const views=['Needs me','Needs review','Claude working','Inbox','Projects','Activity','Archive'];
const validLink=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='github.com'?u.href:null}catch{return null}};
async function read(path){const r=await fetch(ROOT+path+'?ref=main&_='+Date.now(),{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error(path+' HTTP '+r.status);return r.json()}
function classify(x){
 const text=(x.detail||'').toLowerCase(),title=(x.title||'').toLowerCase();
 if(x.task_type)return x.task_type;
 if(x.owner==='You'&&(/decision|approval|proposal|experiment|readiness/.test(title)||x.work==='Ready for approval'))return 'decision_request';
 if(x.owner==='ChatGPT'&&(/pr\s*#?\d+|pr \d+/.test(title)||x.link?.includes('/pull/')))return 'review_request';
 if(x.work==='Done')return 'completed';
 if(/deferred|parked|idle|inactive/.test(title))return 'deferred';
 if(/blocked|cannot reach|could not reach|failed/.test(title)&&x.work!=='Done')return 'blocked';
 if(x.work==='In progress')return 'progress';
 return 'information';
}
function normalize(x,project,archived=false){
 if(!x||typeof x.id!=='string'||typeof x.title!=='string')return null;
 const o={id:x.id,project:x.project||project,title:x.title,detail:String(x.detail||x.description||''),review:x.review||'Unread',work:x.work||'In progress',owner:x.owner||'Nobody',updated:String(x.updated||''),archived:archived||x.archived===true,link:validLink(x.link),workstream:x.workstream||((String(x.detail||'').match(/^\[([^\]]+)\]/)||[])[1])||'',updates:Array.isArray(x.updates)?x.updates:[],latest_commit_sha:x.latest_commit_sha||'',last_reviewed_commit_sha:x.last_reviewed_commit_sha||'',outstanding_findings:x.outstanding_findings||[],headline:typeof x.headline==='string'?x.headline:'',summary_text:typeof x.summary==='string'?x.summary:'',recommendation:typeof x.recommendation==='string'?x.recommendation:'',required_action:typeof x.required_action==='string'?x.required_action:'',decision_options:Array.isArray(x.decision_options)?x.decision_options.filter(v=>typeof v==='string').slice(0,8):[],evidence:Array.isArray(x.evidence)?x.evidence.filter(v=>typeof v==='string').slice(0,12):[]};
 o.task_type=classify({...o,task_type:x.task_type});return o;
}
function collect(registry,results,legacy){
 const map=new Map(),errors=[];
 function add(x,project,archived,fromV2=false){
  const n=normalize(x,project,archived);if(!n)return;
  const old=map.get(n.id);if(!old){map.set(n.id,n);return}
  if(fromV2){if(n.updated>=old.updated)map.set(n.id,n);else map.set(n.id,{...old,task_type:n.task_type,updates:n.updates,last_reviewed_commit_sha:n.last_reviewed_commit_sha});return}
  if(n.updated>=old.updated)map.set(n.id,{...old,...n,task_type:old.updates.length?old.task_type:n.task_type,updates:old.updates.length?old.updates:n.updates,last_reviewed_commit_sha:old.last_reviewed_commit_sha||n.last_reviewed_commit_sha});
 }
 for(const x of legacy.items||[])add(x,x.project||'General',false);
 results.forEach((r,i)=>{const p=registry.projects[i];
  if(r.tasks?.version===2)for(const x of r.tasks.tasks||[])add(x,p.name,!!x.archived,true);
  for(const type of ['inbox','archive']){if(!r[type]){errors.push(p.name+' '+type);continue}for(const x of r[type].items||[])add(x,p.name,type==='archive')}
 });
 return {records:[...map.values()],errors};
}
function outcome(x){
 const t=(x.detail||'').toLowerCase();
 if(x.work==='Done'){
  if(/(result|verdict).*fail|failed validation|\bfailed\b.*\b(sharpe|threshold|criterion|backtest)\b/.test(t))return ['Research finished — failed','No trading changes authorized'];
  if(/resolved|restored|recovered/.test(t))return ['Resolved','No further action reported'];
  return ['Completed','No action required unless otherwise noted'];
 }
 if(x.owner==='You')return [x.work==='Ready for approval'?'Your approval needed':'Your decision needed','Waiting for your input'];
 if(x.task_type==='review_request'&&['ChatGPT','Codex'].includes(x.owner))return ['Awaiting AI review','No action required from you'];
 if(x.work==='Changes requested')return ['Changes requested','Claude to address review findings'];
 if(x.task_type==='blocked')return ['Blocked','Waiting for dependency'];
 if(x.task_type==='deferred')return ['Deferred','Not active'];
 return [x.owner==='Claude'?'Claude working':'In progress','No action required from you'];
}
function summary(x){const s=(x.detail||'').replace(/^\[[^\]]+\]\s*/,'').replace(/^Type:\s*\w+\s*/i,'');const first=s.split(/(?<=[.!?])\s+/)[0]||'';return first.length>190?first.slice(0,187)+'…':first}
function presentation(x){
 const raw=x.detail||'';
 const rec=x.recommendation||((raw.match(/Recommendation:\s*([^\n.]{1,170})/i)||[])[1]||'').trim();
 const action=x.required_action||((raw.match(/Owner action:\s*([^\n.]{1,160})/i)||[])[1]||'').trim();
 const headline=x.headline||x.title;
 const brief=x.summary_text||summary(x);
 return {headline,brief,rec,action};
}
function decisionPanel(x,p){
 if(x.owner!=='You')return '';
 const independent=recommendations[x.id];
 const chatgpt=independent?'<div class="decision-line"><strong>ChatGPT recommendation</strong><p>'+esc(independent.summary)+'</p><p class="muted">'+esc(independent.reason||'')+'</p></div>':'<div class="decision-line"><strong>ChatGPT recommendation</strong><p>Not yet recorded. Claude\'s recommendation is not an independent ChatGPT review.</p></div>';
 const recommendation=p.rec?'<div class="decision-line"><strong>Claude recommendation</strong><p>'+esc(p.rec)+'</p></div>':'';
 const action=p.action?'<div class="decision-line"><strong>What you need to decide</strong><p>'+esc(p.action)+'</p></div>':'';
 const options=x.decision_options.length?'<div class="decision-line"><strong>Options</strong><ul>'+x.decision_options.map(o=>'<li>'+esc(o)+'</li>').join('')+'</ul></div>':'';
 return chatgpt+recommendation+action+options;
}
function optionList(id,values,current){const el=$(id);el.innerHTML=values.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('');el.value=current;if(el.value!==current){el.value='all';filters[id.slice(7)]='all'}}
function filtered(){
 const q=$('search').value.trim().toLowerCase();
 return records.filter(x=>(view==='Archive'?x.archived:!x.archived)
 &&(view!=='Needs me'||x.owner==='You')
 &&(view!=='Needs review'||x.task_type==='review_request'&&['ChatGPT','Codex'].includes(x.owner))
 &&(view!=='Claude working'||x.owner==='Claude'&&x.work!=='Done')
 &&(view!=='Inbox'||x.owner==='You'||x.task_type==='review_request'&&['ChatGPT','Codex'].includes(x.owner)||x.task_type==='blocked')
 &&(filters.project==='all'||x.project===filters.project)
 &&(filters.workstream==='all'||x.workstream===filters.workstream)
 &&(filters.status==='all'||x.work===filters.status||x.review===filters.status)
 &&(filters.owner==='all'||x.owner===filters.owner)
 &&[x.title,x.detail,x.project,x.workstream].join(' ').toLowerCase().includes(q))
 .sort((a,b)=>filters.sort==='project'?a.project.localeCompare(b.project):filters.sort==='oldest'?a.updated.localeCompare(b.updated):b.updated.localeCompare(a.updated));
}
function render(){
 const active=records.filter(x=>!x.archived),projectsNames=[...new Set([...projects.map(p=>p.name),...records.map(x=>x.project)])].sort();
 optionList('filter-project',[['all','All projects'],...projectsNames.map(n=>[n,n])],filters.project);
 optionList('filter-workstream',[['all','All workstreams'],...[...new Set(records.map(x=>x.workstream).filter(Boolean))].sort().map(n=>[n,n])],filters.workstream);
 optionList('filter-status',[['all','All statuses'],...['Unread','Reviewing','Acknowledged','Needs clarification','Not started','In progress','Changes requested','Ready for approval','Approved','Done'].map(s=>[s,s])],filters.status);
 optionList('filter-owner',[['all','Anyone'],...['You','Claude','ChatGPT','Codex','External / Waiting','Nobody'].map(s=>[s,s])],filters.owner);$('filter-sort').value=filters.sort;
 const counts=[['Needs your decision',active.filter(x=>x.owner==='You').length],['Awaiting AI review',active.filter(x=>x.task_type==='review_request'&&['ChatGPT','Codex'].includes(x.owner)).length],['Claude working',active.filter(x=>x.owner==='Claude'&&x.work!=='Done').length],['Ready for approval',active.filter(x=>x.work==='Ready for approval').length]];
 $('stats').innerHTML=counts.map(([label,n])=>'<div class="stat"><small>'+esc(label)+'</small><strong>'+n+'</strong></div>').join('');
 $('tabs').innerHTML=views.map(t=>'<button data-view="'+esc(t)+'" class="'+(view===t?'active':'')+'" aria-pressed="'+(view===t)+'">'+esc(t)+'</button>').join('');
 const rows=filtered();$('result-count').textContent=rows.length+' item'+(rows.length===1?'':'s');
 $('items').innerHTML=rows.length?rows.map(x=>{const [label,sub]=outcome(x),p=presentation(x);return '<article class="item"><div class="item-top"><span class="muted">'+esc(x.project)+(x.workstream?' · '+esc(x.workstream):'')+'</span><span class="state">'+esc(label)+'</span></div><h3>'+esc(p.headline)+'</h3><p class="outcome">'+esc(sub)+'</p><p class="short">'+esc(p.brief)+'</p>'+decisionPanel(x,p)+'<div class="item-bottom"><span>'+esc(x.owner==='You'?'Needs you':x.owner==='Claude'?'With Claude':x.owner==='ChatGPT'?'With ChatGPT':'No action needed')+'</span><span>'+esc(x.updated.slice(0,10))+'</span></div><details><summary>Full report and technical details</summary><p class="detail">'+esc(x.detail)+'</p><p class="muted">Review: '+esc(x.review)+' · Work: '+esc(x.work)+' · Next: '+esc(x.owner)+'</p>'+(x.latest_commit_sha?'<p class="muted">Latest commit: '+esc(x.latest_commit_sha)+' · Last reviewed: '+esc(x.last_reviewed_commit_sha||'Not recorded')+'</p>':'')+(x.link?'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(x.link)+'">Open GitHub evidence</a></p>':'')+'</details></article>'}).join(''):'<div class="item empty">Nothing needs attention in this view.</div>';
}
async function load(){
 $('refresh').disabled=true;$('notice').textContent='Refreshing GitHub reports…';
 try{const registry=await read('data/projects.json');if(!Array.isArray(registry.projects))throw Error('Invalid registry');
 const [recommendationResult,legacy,...res]=await Promise.allSettled([read('data/chatgpt-recommendations.json'),read('data/inbox.json'),...registry.projects.map(async p=>{const [inbox,archive,tasks]=await Promise.allSettled([read(p.inbox),read(p.archive),read(p.tasks||'data/projects/'+p.id+'/tasks.json')]);return {inbox:inbox.status==='fulfilled'?inbox.value:null,archive:archive.status==='fulfilled'?archive.value:null,tasks:tasks.status==='fulfilled'?tasks.value:null}})]);
 const combined=collect(registry,res.map(x=>x.status==='fulfilled'?x.value:{inbox:null,archive:null}),legacy.status==='fulfilled'?legacy.value:{items:[]});
 records=combined.records;projects=registry.projects;recommendations=recommendationResult.status==='fulfilled'&&recommendationResult.value?.recommendations?recommendationResult.value.recommendations:{};
 $('notice').textContent='Synced from GitHub · '+new Date().toLocaleTimeString()+(combined.errors.length?' · Some sources unavailable':'');
 }catch(e){$('notice').textContent='Refresh failed: '+e.message+'. Showing last loaded data.'}
 finally{$('refresh').disabled=false;render()}
}
$('tabs').onclick=e=>{const b=e.target.closest('[data-view]');if(b){view=b.dataset.view;render()}};
$('search').oninput=render;['project','workstream','status','owner','sort'].forEach(k=>{$('filter-'+k).onchange=e=>{filters[k]=e.target.value;render()}});
$('clear-filters').onclick=()=>{filters={project:'all',workstream:'all',status:'all',owner:'all',sort:'newest'};$('search').value='';render()};$('refresh').onclick=load;render();load();
