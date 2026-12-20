const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const registry=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/projects.json'),'utf8'));
const expected=['trading','agent-headquarters','bulletin'];
assert.deepEqual(registry.projects.map(p=>p.id).sort(),expected.sort());
for(const p of registry.projects){
 assert.equal(p.inbox,'data/projects/'+p.id+'/inbox.json');
 assert.equal(p.archive,'data/projects/'+p.id+'/archive.json');
 assert(fs.existsSync(path.join(__dirname,'..',p.inbox)),'missing inbox: '+p.id);
 assert(fs.existsSync(path.join(__dirname,'..',p.archive)),'missing archive: '+p.id);
}
assert.equal(registry.projects.find(p=>p.id==='trading').tasks,'data/projects/trading/tasks.json');
console.log('registry migration checks passed');
