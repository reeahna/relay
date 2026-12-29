/* Relay event discovery and deterministic pilot fold. No writes, no credentials. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RelayEvents=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const TYPES=new Set(['review_request','review_result','decision_recommendation','owner_decision','progress','merge_verified','completed','deferred']);
 const SHA=/^[a-f0-9]{40}$/;
 const PATH=/^data\/events\/[a-z0-9-]+\/[a-zA-Z0-9_-]+\.json$/;
 function validate(e){
  if(!e||e.schema_version!==1||typeof e.event_id!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(e.event_id))throw Error('Invalid event id');
  if(!/^[a-z0-9-]+$/.test(e.project_id||'')||typeof e.record_id!=='string'||!e.record_id.trim())throw Error('Invalid project or record');
  if(!TYPES.has(e.event_type)||typeof e.source!=='string'||!e.source.trim())throw Error('Invalid type or source');
  if(!Number.isFinite(Date.parse(e.created_at)))throw Error('Invalid event time');
  if(!e.payload||typeof e.payload!=='object'||Array.isArray(e.payload))throw Error('Invalid payload');
  if(e.commit_sha!=null&&!SHA.test(e.commit_sha))throw Error('Commit SHA must be full length');
  if(e.event_type==='review_result'&&(!SHA.test(e.commit_sha||'')||typeof e.payload.review_link!=='string'))throw Error('Review result lacks exact SHA or review URL');
  return e;
 }
 function normalizeManifest(m){
  if(!m||m.version!==1||!Array.isArray(m.paths))throw Error('Invalid manifest');
  const paths=m.paths.filter(p=>typeof p==='string'&&PATH.test(p));
  if(paths.length!==m.paths.length)throw Error('Manifest contains unsafe paths');
  if(new Set(paths).size!==paths.length)throw Error('Duplicate paths');
  if(paths.length>1000)throw Error('Manifest exceeds safe event limit');
  return paths.sort();
 }
 // Enforce limits even when a server advertises an incorrect Content-Length.
 async function readBounded(response,limit){
  const declared=Number(response.headers?.get?.('content-length')||0);
  if(declared>limit)throw Error('JSON response too large');
  if(typeof response.text==='function'){
   const raw=await response.text();
   if(raw.length>limit||encodeURIComponent(raw).replace(/%[0-9A-F]{2}/g,'x').length>limit)throw Error('JSON response too large');
   return JSON.parse(raw);
  }
  // Test fetchers without text() retain JSON compatibility.
  return response.json();
 }
 async function timedGet(get,url){
  const controller=typeof AbortController==='function'?new AbortController():null;
  let timer;
  try{
   const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller?.abort();reject(Error('Fetch timeout'))},10000)});
   return await Promise.race([get(url,{cache:'no-store',...(controller?{signal:controller.signal}:{})}),deadline]);
  }finally{clearTimeout(timer)}
 }
 async function discover(base,fetcher){
  const root=String(base||'./').replace(/\/?$/,'/');
  const get=fetcher||fetch;
  const response=await timedGet(get,root+'events-manifest.json');
  if(!response.ok)throw Error('Manifest HTTP '+response.status);
  const paths=normalizeManifest(await readBounded(response,128*1024));
  const events=[],errors=[];
  // Bounded concurrency prevents large manifests from flooding the browser.
  for(let offset=0;offset<paths.length;offset+=8){
   const batch=paths.slice(offset,offset+8);
   const results=await Promise.allSettled(batch.map(async p=>{
   const r=await timedGet(get,root+p);
   if(!r.ok)throw Error(p+' HTTP '+r.status);
   const event=validate(await readBounded(r,64*1024));
   if(event.project_id!==p.split('/')[2])throw Error('Event project does not match manifest path');
   return {path:p,event};
  }));
   results.forEach((r,i)=>{if(r.status==='fulfilled')events.push(r.value.event);else errors.push({path:batch[i],error:String(r.reason)})});
  }
  const seen=new Map(),conflicts=new Set();
  for(const e of events){
   const prev=seen.get(e.event_id);
   if(prev&&JSON.stringify(prev)!==JSON.stringify(e)){errors.push({path:e.event_id,error:'Conflicting duplicate event ID'});conflicts.add(e.event_id)}
   else seen.set(e.event_id,e);
  }
  return {events:[...seen.values()].filter(e=>!conflicts.has(e.event_id)),errors,discovered:paths.length,healthy:errors.length===0};
 }
 function fold(initial,events){
  const tasks=new Map((initial||[]).map(t=>[(t.project_id||t.project||'')+'::'+t.id,{...t}]));
  const warnings=[];
  const sorted=[...events].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.event_id.localeCompare(b.event_id));
  for(const e of sorted){
   const key=e.project_id+'::'+e.record_id;
   const task=tasks.get(key);
   if(!task){warnings.push('Unknown task '+e.record_id);continue}
   const next={...task};
   if(e.event_type==='progress'&&typeof e.payload.summary==='string')next.latest_update=e.payload.summary;
   if(e.event_type==='review_request'&&SHA.test(e.commit_sha||'')){
    // An event is not GitHub authority: never replace a verified newer head.
    if(next.latest_commit_sha&&next.latest_commit_sha!==e.commit_sha){warnings.push('Unverified head change for '+e.record_id);next.head_verification_pending=true;}
    else {next.latest_commit_sha=e.commit_sha;next.owner='ChatGPT';next.review='Unread';next.review_outcome='not_reviewed';}
   }
   if(e.event_type==='review_result'){
    if(next.latest_commit_sha!==e.commit_sha){warnings.push('Stale review for '+e.record_id);continue}
    // An event alone is not independent proof that a GitHub review was posted.
    next.review_evidence_pending=true;next.review_result_link=e.payload.review_link;
   }
   if(e.event_type==='decision_recommendation'){next.recommendation_pending_verification=true;warnings.push('Recommendation requires authenticated evidence: '+e.record_id)}
   if(e.event_type==='owner_decision'){next.owner_decision_pending_verification=true;warnings.push('Owner decision requires authenticated evidence: '+e.record_id)}
   if(e.event_type==='merge_verified'){next.merge_pending_verification=true;warnings.push('Merge requires GitHub verification: '+e.record_id)}
   tasks.set(key,next);
  }
  return {tasks:[...tasks.values()],warnings};
 }
 return {validate,normalizeManifest,discover,fold};
});
