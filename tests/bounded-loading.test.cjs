const assert=require('node:assert/strict');
const {discover,normalizeManifest}=require('../src/relay-events.js');
assert.throws(()=>normalizeManifest({version:1,paths:Array.from({length:1001},(_,i)=>'data/events/trading/e'+i+'.json')}),/limit/);
(async()=>{
 let active=0,max=0;
 const paths=Array.from({length:25},(_,i)=>'data/events/trading/e'+i+'.json');
 const result=await discover('./',async url=>{
  if(url.endsWith('events-manifest.json'))return {ok:true,json:async()=>({version:1,paths})};
  active++;max=Math.max(max,active);
  await Promise.resolve();await Promise.resolve();
  active--;
  return {ok:true,json:async()=>({schema_version:1,event_id:url.split('/').pop().replace('.json',''),project_id:'trading',record_id:'task',source:'ChatGPT',event_type:'progress',created_at:'2026-12-14T23:00:00Z',payload:{}})};
 });
 assert.equal(result.events.length,25);assert.equal(result.healthy,true);
 assert(max<=8,'fetch concurrency must remain bounded');
 console.log('bounded event loading passed');
})().catch(e=>{console.error(e);process.exitCode=1});
