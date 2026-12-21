const assert=require('node:assert/strict');const {discover}=require('../src/relay-events.js');
const path='data/events/trading/a.json',manifest={version:1,paths:[path]};
(async()=>{
 const oversized=await discover('./',async url=>url.endsWith('events-manifest.json')?{ok:true,text:async()=>JSON.stringify(manifest),headers:{get:()=>null}}:{ok:true,text:async()=>'{'+(' '.repeat(65537))+'}',headers:{get:()=>null}});
 assert.equal(oversized.healthy,false);assert.equal(oversized.events.length,0);
 await assert.rejects(()=>discover('./',async url=>({ok:true,text:async()=>JSON.stringify(manifest),headers:{get:()=>200000}})),/too large/);
 console.log('event response size tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
