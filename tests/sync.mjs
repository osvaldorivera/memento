import {spawn,execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const dir = mkdtempSync('.build/sync-');
const env = {...process.env,MEMENTO_DIR:dir};
const native='.build/blood-worktree/.build';
const engine='.build/store-check';
execFileSync('swiftc',['-module-cache-path','.build/clang','-import-objc-header',native+'/memento.h',
  'macos/Core.swift','tests/store.swift',native+'/libmemento.a','-o',engine],{env,stdio:'inherit'});
const graphics=input=>execFileSync(engine,['--graphics'],{env,input,encoding:'utf8'});
assert.equal(graphics('read'),'auto');
assert.equal(graphics('off'),'off');
assert.equal(graphics('read'),'off');
assert.throws(()=>graphics('../invalid'),error=>error.status===2);
assert.equal(graphics('on'),'on');
assert.equal(readFileSync(dir+'/hourglass-mode','utf8'),'on');
const run = (exe, p) => JSON.parse(execFileSync(exe,[p?'--save-profile':'--profile'],
  {env, input:p?JSON.stringify(p):'', encoding:'utf8',stdio:['pipe','pipe','pipe']}));
for(const format of ['--csv','--png']){
  const output=execFileSync('./memento',[format],{env});
  const options={env,input:output.toString('base64')};
  assert.deepEqual(execFileSync(engine,[format],options),output);
  assert.throws(()=>execFileSync(engine,[format==='--csv'?'--png':'--csv'],options),e=>e.status===2);
  assert.throws(()=>execFileSync(engine,[format],{env,input:'!!!!'}),e=>e.status===2);
}
console.log('PASS: Swift and Blood accept matching exports and reject malformed or mislabeled data');
const first = run('./memento');
const legacy = {...first}; delete legacy.shape; delete legacy.milestones;
const upgraded = run('./memento',legacy);
assert.equal(upgraded.shape,'circle');
assert.deepEqual(upgraded.milestones,[]);
const changed = run(engine,{...upgraded,age:28,span:83,minutes:32,task:'Walking'});
assert.deepEqual(changed,run('./memento'));
const desktop = JSON.parse(execFileSync('./memento',['--desktop-model'],{env,encoding:'utf8'}));
assert.deepEqual(desktop.profile,changed);
assert.equal(desktop.total,83*52);
assert.equal(desktop.elapsed,28*52);
assert.equal(desktop.remaining,55*52);
assert.equal(desktop.weeksPerYear,52);
const csv = execFileSync('./memento',['--csv'],{env,encoding:'utf8'}).trimEnd().split('\n').slice(1);
assert.equal(desktop.activity,csv.map(row=>row.split(',').at(-1)).join(''));
const themed = run('./memento',{...changed,theme:'passive-blue'});
assert.equal(themed.theme,'passive-blue');
assert.deepEqual(themed,run(engine));
assert.deepEqual(themed,run('./memento'));
const marked = run('./memento',{...themed,shape:'square',milestones:[{name:'College',start_date:'2026-12-27',end_date:'2029-05-20',start_week:28*52,end_week:28*52+126}]});
assert.equal(marked.shape,'square');
assert.equal(marked.milestones[0].name,'College');
assert.deepEqual(marked,run(engine));
assert.throws(()=>run('./memento',{...marked,shape:'triangle'}),e=>e.status===2);
const family={name:'Family',age:42,span:91,minutes:0,task:'Sleep',theme:'blood-red',shape:'circle',milestones:[]};
const familyActive=run('./memento',{...marked,active_profile:'Family',profiles:[...marked.profiles,family],
  age:family.age,span:family.span,minutes:family.minutes,task:family.task,theme:family.theme,shape:family.shape,milestones:[]});
assert.equal(familyActive.active_profile,'Family');
assert.equal(familyActive.profiles.length,2);
assert.equal(familyActive.profiles.find(p=>p.name==='default').milestones[0].name,'College');
const defaultTable=familyActive.profiles.find(p=>p.name==='default');
const restored=run('./memento',{...familyActive,active_profile:'default',age:defaultTable.age,span:defaultTable.span,
  minutes:defaultTable.minutes,task:defaultTable.task,theme:defaultTable.theme,shape:defaultTable.shape,milestones:defaultTable.milestones});
assert.equal(restored.active_profile,'default');
assert.equal(restored.age,28);
assert.equal(restored.milestones[0].name,'College');
assert.throws(()=>run('./memento',first), e=>e.status===3);
assert.throws(()=>run(engine,first), e=>e.status===3);
assert.throws(()=>run(engine,{...changed,age:95}), e=>e.status===2);
assert.ok(execFileSync('./memento',['--overlay','52'],{env}).includes('tRNS'));
const both = await Promise.all([40,50].map(age=>new Promise(resolve=>{
  const child=spawn(age===40?engine:'./memento',['--save-profile'],{env});
  child.on('exit',resolve);
  child.stdin.end(JSON.stringify({...restored,age}));
})));
assert.deepEqual(both.sort(),[0,3]);
let latest = run(engine);
const lovedOnes=Array.from({length:40},(_,i)=>({name:`Loved one ${i+1}`,age:24+i,span:80,minutes:0,
  task:'Sleep',theme:i%2?'passive-blue':'blood-red',shape:'circle',milestones:[]}));
const currentLovedOne=lovedOnes.at(-1);
latest=run('./memento',{...latest,...currentLovedOne,active_profile:currentLovedOne.name,
  profiles:[...latest.profiles,...lovedOnes]});
assert.equal(latest.profiles.length,42);
assert.equal(latest.active_profile,'Loved one 40');
assert.deepEqual(latest,run(engine));
const firstLovedOne=latest.profiles.find(p=>p.name==='Loved one 1');
latest=run('./memento',{...latest,...firstLovedOne,active_profile:firstLovedOne.name});
assert.equal(latest.active_profile,'Loved one 1');
assert.equal(latest.age,24);
console.log('PASS: linked Mac store and CLI share one profile, stale/invalid saves rejected, concurrent edits serialized');
const menu=(action,name,revision)=>execFileSync(engine,['--desktop-edit'],{
  env,input:JSON.stringify({action,name,revision}),stdio:['pipe','pipe','pipe']
});
menu('shape','square',latest.revision);
const squared=run('./memento');
assert.equal(squared.shape,'square');
assert.equal(squared.age,latest.age);
assert.throws(()=>menu('theme','blood-red',latest.revision));
assert.throws(()=>menu('settings','',squared.revision));
assert.throws(()=>menu('select','Unknown',squared.revision));
assert.deepEqual(run(engine),squared);
menu('select','Loved one 40',squared.revision);
assert.equal(run('./memento').active_profile,'Loved one 40');
console.log('PASS: desktop menu edits preserve age and reject stale or unauthorized changes');
const path=dir+'/profile.json';
const stored=()=>readFileSync(path);
const sealed=()=>stored().subarray(0,16).toString()==='memento-sealed1\n';
assert.ok(sealed()&&!stored().includes('active_profile'));
const plain=run('./memento');
for(const [exe,options] of [['./memento',['--profile']],[engine,['--profile']]]){
  writeFileSync(path,JSON.stringify(plain));
  assert.deepEqual(JSON.parse(execFileSync(exe,options,{env,input:'',encoding:'utf8'})),plain);
  assert.ok(sealed());
}
const tampered=stored(); tampered[tampered.length-1]^=1;
writeFileSync(path,tampered);
assert.throws(()=>run('./memento'));
assert.throws(()=>run(engine,plain));
assert.deepEqual(stored(),tampered);
console.log('PASS: saved profiles are encrypted, old plaintext is migrated and tampering is refused');
writeFileSync(path,'bad');
assert.throws(()=>run('./memento'));
assert.throws(()=>run(engine));
assert.throws(()=>run(engine,squared));
assert.equal(readFileSync(path,'utf8'),'bad');
