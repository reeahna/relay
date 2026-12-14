'use strict';
const ROOT='https://api.github.com/repos/reeahna/relay/contents/';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const views=['Needs me','Inbox','Projects','Activity','Archive'];
let records=[],projects=[],view='Needs me',filter={project:'all',status:'all',owner:'all',sort:'newest'},lastSync='';
const validLink=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='github.com'?u.href:null}catch{return null}};
async function read(path){
 const response=await fetch(ROOT+path+'?ref=main&_='+Date.now(),{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json'}});
 if(!response.ok)throw Error(path+': HTTP '+response.status);
 return response.json();
}
function normalize(x,project,archived){
 if(!x||typeof x.id!=='string'||typeof x.title!=='string')return null;
 return {id:x.id,project:x.project||project,title:x.title,detail:String(x.detail||''),review:x.review||'Unread',work:x.work||'In progress',owner:x.owner||'Nobody',updated:String(x.updated||''),archived:archived||x.archived===true,link:validLink(x.link)};
}
function choose(a,b){return String(a.updated).localeCompare(String(b.updated))>=0?a:b}
function collect(registry,results,legacy){
 const map=new Map(),errors=[];
 // Legacy records are kept visible during the transition; project-folder records win ties.
 for(const x of legacy.items||[]){const n=normalize(x,x.project||'Unassigned',false);if(n)map.set(n.id,n)}
 results.forEach((result,i)=>{
  const p=registry.projects[i];
  for(const type of ['inbox','archive']){
   const data=result[type];if(!data){errors.push(p.name+' '+type+' unavailable');continue}
   for(const x of data.items||[]){const n=normalize(x,p.name,type==='archive');if(!n)continue;const prev=map.get(n.id);if(!prev||String(n.updated)>=String(prev.updated))map.set(n.id,n)}
  }
 });
 return {items:[...map.values()],errors};
}
function options(id,values,current){const e=$(id);e.innerHTML=values.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');e.value=current;if(e.value!==current){e.value='all';filter[id.slice(7)]='all'}}
function visible(){
 const q=$('search').value.trim().toLowerCase();
 return records.filter(x=>(view==='Archive'?x.archived:!x.archived)
 &&(view!=='Needs me'||x.owner==='You')
 &&(view!=='Inbox'||['Unread','Needs clarification'].includes(x.review))
 &&(filter.project==='all'||x.project===filter.project)
 &&(filter.status==='all'||x.review===filter.status||x.work===filter.status)
 &&(filter.owner==='all'||x.owner===filter.owner)
 &&[x.title,x.detail,x.project,x.owner].join(' ').toLowerCase().includes(q))
 .sort((a,b)=>filter.sort==='project'?a.project.localeCompare(b.project):filter.sort==='oldest'?a.updated.localeCompare(b.updated):b.updated.localeCompare(a.updated));
}
function render(){
 const names=[...new Set([...projects.map(x=>x.name),...records.map(x=>x.project)])].sort();
 options('filter-project',[['all','All projects'],...names.map(n=>[n,n])],filter.project);
 options('filter-status',[['all','All statuses'],...['Unread','Reviewing','Acknowledged','Needs clarification','Not started','In progress','Changes requested','Ready for approval','Approved','Done'].map(x=>[x,x])],filter.status);
 options('filter-owner',[['all','Anyone'],...['You','Claude','ChatGPT','Codex','External / Waiting','Nobody'].map(x=>[x,x])],filter.owner);
 $('filter-sort').value=filter.sort;
 const active=records.filter(x=>!x.archived);
 const stats=[['Needs your decision',active.filter(x=>x.owner==='You').length],['Awaiting review',active.filter(x=>['ChatGPT','Codex'].includes(x.owner)).length],['Changes requested',active.filter(x=>x.work==='Changes requested').length],['Ready for approval',active.filter(x=>x.work==='Ready for approval').length],['Done',active.filter(x=>x.work==='Done').length]];
 $('stats').innerHTML=stats.map(([name,n])=>'<div class="stat"><small>'+esc(name)+'</small><strong>'+n+'</strong></div>').join('');
 $('tabs').innerHTML=views.map(x=>'<button type="button" data-view="'+x+'" class="'+(view===x?'active':'')+'" aria-pressed="'+(view===x)+'">'+x+'</button>').join('');
 const rows=visible();$('result-count').textContent=rows.length+' item'+(rows.length===1?'':'s')+' shown';
 if(view==='Projects'&&filter.project==='all'&&!$('search').value&&!rows.length){$('items').innerHTML='<div class="item">No project updates yet.</div>';return}
 $('items').innerHTML=rows.length?rows.map(x=>'<article class="item"><small>'+esc(x.project)+' · '+esc(x.updated)+'</small><h3>'+esc(x.title)+'</h3><p class="detail">'+esc(x.detail)+'</p><div><span class="pill">Review: '+esc(x.review)+'</span><span class="pill">Work: '+esc(x.work)+'</span><span class="pill">Next: '+esc(x.owner)+'</span></div>'+(x.link?'<p><a href="'+esc(x.link)+'" target="_blank" rel="noopener noreferrer">GitHub evidence</a></p>':'')+'</article>').join(''):'<div class="item">No matching items.</div>';
}
async function load(){
 $('refresh').disabled=true;$('notice').textContent='Refreshing GitHub records…';
 try{
  const registry=await read('data/projects.json');
  if(registry.version!==1||!Array.isArray(registry.projects))throw Error('Invalid project registry');
  const paths=new Set();for(const p of registry.projects){if(!/^[a-z0-9-]+$/.test(p.id)||!p.name||p.inbox!=='data/projects/'+p.id+'/inbox.json'||p.archive!=='data/projects/'+p.id+'/archive.json'||paths.has(p.id))throw Error('Invalid project entry');paths.add(p.id)}
  const [legacyResult,...results]=await Promise.allSettled([read('data/inbox.json'),...registry.projects.map(async p=>{const [a,b]=await Promise.allSettled([read(p.inbox),read(p.archive)]);return {inbox:a.status==='fulfilled'?a.value:null,archive:b.status==='fulfilled'?b.value:null}})]);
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
['project','status','owner','sort'].forEach(k=>{$('filter-'+k).onchange=e=>{filter[k]=e.target.value;render()}});
$('clear-filters').onclick=()=>{filter={project:'all',status:'all',owner:'all',sort:'newest'};$('search').value='';render()};
$('refresh').onclick=load;
render();load();
