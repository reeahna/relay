const assert=require('node:assert/strict');
const {discover}=require('../src/relay-events.js');
const base={schema_version:1,event_id:'same',project_id:'trading',record_id:'task',source:'ChatGPT',event_type:'progress',created_at:'2026-12-14T23:00:00Z',payload:{summary:'one'}};
const manifest={version:1,paths:['data/events/trading/a.json','data/events/trading/b.json']};
(async()=>{
 const fetcher=async url=>({ok:true,json:async()=>url.endsWith('events-manifest.json')?manifest:url.endsWith('a.json')?base:{...base,payload:{summary:'two'}}});
 const result=await discover('./',fetcher);
 assert.equal(result.healthy,false);
 assert.equal(result.events.length,0,'conflicting event ID must quarantine both versions');
 assert(result.errors.some(e=>e.error.includes('Conflicting duplicate')));
 console.log('duplicate event quarantine passed');
})().catch(e=>{console.error(e);process.exitCode=1});
