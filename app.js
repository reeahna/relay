'use strict';
const ROOT='https://api.github.com/repos/reeahna/relay/contents/';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const views=['Needs me','Needs review','Needs Claude','Inbox','Projects','Activity','Archive'];
let records=[],projects=[],view='Needs me',filter={project:'all',status:'all',owner:'all',sort:'newest',type:'all'},lastSync='';
const validLink=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='github.com'?u.href:null}catch{return null}};
async function read(path){
 const response=await fetch(ROOT+path+'?ref=main&_='+Date.now(),{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});
 if(!response.ok)throw Error(path+': HTTP '+response.status);
 return response.json();
}
function normalize(x,project,archived){
 if(!x||typeof x.id!=='string'||typeof x.title!=='string')return null;
 return {id:x.id,project:x.project||project,title:x.title,detail:String(x.detail||''),review:x.review||'Unread',work:x.work||'In progress',owner:x.owner||'Nobody',updated:String(x.updated||''),archived:archived||x.archived===true,link:validLink(x.link),task_type:x.task_type||'information',updates:Array.isArray(x.updates)?x.updates:[],latest_commit_sha:x.latest_commit_sha||null,last_reviewed_commit_sha:x.last_reviewed_commit_sha||null,review_outcome:x.review_outcome||'not_reviewed',outstanding_findings:x.outstanding_findings||[]};
}
// Only exact GitHub commit identities may establish that a PR head was reviewed.
const fullSha=s=>typeof s==='string'&&/^[0-9a-f]{40}$/i.test(s);
function reconcileReview(x){
 if(x.archived||!x.link||!/\/pull\/\d+(?:$|[?#])/.test(x.link))return x;
 // Do not reopen completed, merged, deferred or unrelated PR-linked followups.
 const reviewable=x.task_type==='review_request'||
   (['ChatGPT','Codex'].includes(x.owner)&&['Unread','Reviewing'].includes(x.review))||
   ['cleared','approved','changes_requested','cleared_code_review','cleared_document_review'].includes(x.review_outcome);
 if(!reviewable||['Done','Completed','Deferred'].includes(x.work))return x;
 const latest=fullSha(x.latest_commit_sha)?x.latest_commit_sha.toLowerCase():null;
 const reviewed=fullSha(x.last_reviewed_commit_sha)?x.last_reviewed_commit_sha.toLowerCase():null;
 if(!latest||!reviewed||latest!==reviewed){
  return {...x,task_type:'review_request',owner:'ChatGPT',review:'Unread',work:'In progress',review_outcome:'not_reviewed'};
 }
 return x;
}
function collect(registry,results,legacy){
 const map=new Map(),errors=[];
 const addLegacy=(x,project,archived)=>{
  const n=normalize(x,project,archived);if(!n)return;
  const prev=map.get(n.id);
  if(!prev){map.set(n.id,n);return}
  if(String(n.updated)<String(prev.updated))return;
  // Newer v1 reports update operational fields, but cannot erase v2 classification,
  // review history, or the exact reviewed commit.
  map.set(n.id,{...prev,...n,
   task_type:prev.task_type!=='information'?prev.task_type:n.task_type,
   updates:prev.updates.length?prev.updates:n.updates,
   last_reviewed_commit_sha:prev.last_reviewed_commit_sha,
   review_outcome:prev.review_outcome,
   outstanding_findings:prev.outstanding_findings,
   latest_commit_sha:n.latest_commit_sha||prev.latest_commit_sha});
 };
 for(const x of legacy.items||[])addLegacy(x,x.project||'Unassigned',false);
 results.forEach((result,i)=>{
  const p=registry.projects[i];
  if(result.tasks&&result.tasks.version===2&&Array.isArray(result.tasks.tasks)){
   for(const x of result.tasks.tasks){
    const n=normalize({...x,detail:x.description||'',task_type:x.task_type},p.name,!!x.archived);
    if(!n)continue;
    const prev=map.get(n.id);
    if(!prev||String(n.updated)>=String(prev.updated))map.set(n.id,n);
    else map.set(n.id,{...prev,task_type:n.task_type,updates:n.updates,
      last_reviewed_commit_sha:n.last_reviewed_commit_sha,review_outcome:n.review_outcome,
      outstanding_findings:n.outstanding_findings});
   }
  }
  for(const type of ['inbox','archive']){
   const data=result[type];if(!data){errors.push(p.name+' '+type+' unavailable');continue}
   for(const x of data.items||[])addLegacy(x,p.name,type==='archive');
  }
 });
 return {items:[...map.values()].map(reconcileReview),errors};
}
function options(id,values,current){const e=$(id);e.innerHTML=values.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');e.value=current;if(e.value!==current){e.value='all';filter[id.slice(7)]='all'}}
function visible(){
 const q=$('search').value.trim().toLowerCase();
 return records.filter(x=>(view==='Archive'?x.archived:!x.archived)
 &&(view!=='Needs me'||x.owner==='You')
 &&(view!=='Inbox'||(x.task_type==='review_request'&&x.owner==='ChatGPT')||x.task_type==='decision_request')
 &&(view!=='Needs review'||(x.task_type==='review_request'&&['ChatGPT','Codex'].includes(x.owner)))
 &&(view!=='Needs Claude'||x.owner==='Claude')
 &&(filter.project==='all'||x.project===filter.project)
 &&(filter.status==='all'||x.review===filter.status||x.work===filter.status)
 &&(filter.owner==='all'||x.owner===filter.owner)
 &&(filter.type==='all'||x.task_type===filter.type)
 &&[x.title,x.detail,x.project,x.owner].join(' ').toLowerCase().includes(q))
 .sort((a,b)=>filter.sort==='project'?a.project.localeCompare(b.project):filter.sort==='oldest'?a.updated.localeCompare(b.updated):b.updated.localeCompare(a.updated));
}
function render(){
 const names=[...new Set([...projects.map(x=>x.name),...records.map(x=>x.project)])].sort();
 options('filter-project',[['all','All projects'],...names.map(n=>[n,n])],filter.project);
 options('filter-status',[['all','All statuses'],...['Unread','Reviewing','Acknowledged','Needs clarification','Not started','In progress','Changes requested','Ready for approval','Approved','Done'].map(x=>[x,x])],filter.status);
 options('filter-owner',[['all','Anyone'],...['You','Claude','ChatGPT','Codex','External / Waiting','Nobody'].map(x=>[x,x])],filter.owner);
 options('filter-type',[['all','All update types'],...['review_request','review_result','decision_request','decision_result','progress','information','blocked','completed','deferred'].map(x=>[x,x.replaceAll('_',' ')])],filter.type);
 $('filter-sort').value=filter.sort;
 const active=records.filter(x=>!x.archived);
 const stats=[['Needs your decision',active.filter(x=>x.owner==='You').length],['Awaiting review',active.filter(x=>x.task_type==='review_request'&&['ChatGPT','Codex'].includes(x.owner)).length],['Changes requested',active.filter(x=>x.work==='Changes requested').length],['Ready for approval',active.filter(x=>x.work==='Ready for approval').length],['Done',active.filter(x=>x.work==='Done').length]];
 $('stats').innerHTML=stats.map(([name,n])=>'<div class="stat"><small>'+esc(name)+'</small><strong>'+n+'</strong></div>').join('');
 $('tabs').innerHTML=views.map(x=>'<button type="button" data-view="'+x+'" class="'+(view===x?'active':'')+'" aria-pressed="'+(view===x)+'">'+x+'</button>').join('');
 const rows=visible();$('result-count').textContent=rows.length+' item'+(rows.length===1?'':'s')+' shown';
 if(view==='Projects'&&filter.project==='all'&&!$('search').value&&!rows.length){$('items').innerHTML='<div class="item">No project updates yet.</div>';return}
 $('items').innerHTML=rows.length?rows.map(x=>'<article class="item"><small>'+esc(x.project)+' · '+esc(x.updated)+'</small><h3>'+esc(x.title)+'</h3><p class="detail">'+esc(x.detail)+'</p><div><span class="pill">Review: '+esc(x.review)+'</span><span class="pill">Work: '+esc(x.work)+'</span><span class="pill">Next: '+esc(x.owner)+'</span></div>'+(x.latest_commit_sha?'<p><small>Latest commit: '+esc(x.latest_commit_sha)+' · Reviewed: '+esc(x.last_reviewed_commit_sha||'not recorded')+'</small></p>':'')+(x.updates.length?'<details><summary>History ('+x.updates.length+' updates)</summary>'+x.updates.map(u=>'<p><small>'+esc(u.at)+' · '+esc(u.author)+' · '+esc(u.type)+'</small><br>'+esc(u.summary)+'</p>').join('')+'</details>':'')+(x.link?'<p><a href="'+esc(x.link)+'" target="_blank" rel="noopener noreferrer">GitHub evidence</a></p>':'')+'</article>').join(''):'<div class="item">No matching items.</div>';
}
async function load(){
 $('refresh').disabled=true;$('notice').textContent='Refreshing GitHub records…';
 try{
  const registry=await read('data/projects.json');
  if(registry.version!==1||!Array.isArray(registry.projects))throw Error('Invalid project registry');
  const paths=new Set();for(const p of registry.projects){if(!/^[a-z0-9-]+$/.test(p.id)||!p.name||p.inbox!=='data/projects/'+p.id+'/inbox.json'||p.archive!=='data/projects/'+p.id+'/archive.json'||paths.has(p.id))throw Error('Invalid project entry');paths.add(p.id)}
  const [legacyResult,...results]=await Promise.allSettled([read('data/inbox.json'),...registry.projects.map(async p=>{const [a,b,c]=await Promise.allSettled([read(p.inbox),read(p.archive),read(p.tasks||'data/projects/'+p.id+'/tasks.json')]);return {inbox:a.status==='fulfilled'?a.value:null,archive:b.status==='fulfilled'?b.value:null,tasks:c.status==='fulfilled'?c.value:null}})]);
  const legacy=legacyResult.status==='fulfilled'?legacyResult.value:{items:[]};
  const loaded=results.map(r=>r.status==='fulfilled'?r.value:{inbox:null,archive:null});
  const combined=collect(registry,loaded,legacy);
  if(!legacy.items?.length&&!loaded.some(r=>r.inbox||r.archive))throw Error('All data sources unavailable');
  records=combined.items;projects=registry.projects;lastSync=new Date().toLocaleTimeString();
  $('notice').textContent='Synced from GitHub · '+lastSync+(combined.errors.length?' · Partial: '+combined.errors.join(', '):'');
 }catch(e){$('notice').textContent='Refresh failed: '+e.message+'. Showing previously loaded data.'}
 finally{$('refresh').disabled=false;render()}
}
$('tabs').onclick=e=>{const b=e.target.closest('[data-view]');if(b){view=b.dataset.view;render()}};
$('search').oninput=render;
['project','status','owner','sort','type'].forEach(k=>{$('filter-'+k).onchange=e=>{filter[k]=e.target.value;render()}});
$('clear-filters').onclick=()=>{filter={project:'all',status:'all',owner:'all',sort:'newest',type:'all'};$('search').value='';render()};
$('refresh').onclick=load;
render();load();
