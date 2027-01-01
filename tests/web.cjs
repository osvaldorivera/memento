// Test the shipped app with the compiled Blood module, Node Web Crypto and
// a transactional storage double. tests/web-browser.cjs exercises IndexedDB.
const {JSDOM}=require('jsdom');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const {readFileSync}=require('node:fs');
const {webcrypto}=require('node:crypto');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=name=>readFileSync('downloads/web/'+name,'utf8');
const script=read('app.js'),html=read('index.html');
const bytes=Buffer.from(script.match(/bloodBytes = "([^"]+)"/)[1],'base64');
const engine=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
engine.__wasm_call_ctors?.();
const tableVault=vm.runInThisContext('(()=>{'+readFileSync('web/bridge.js','utf8')+'\n'+readFileSync('web/vault.js','utf8')+';return tableVault})()');
function memory(){
  let row;
  return {
    async read(){return structuredClone(row)},
    async write(rev,next){
      if((row?.revision??0)!==rev)throw Error('stale');
      row=structuredClone(next);
    }
  };
}
async function encrypted(){
  const db=memory(),vault=tableVault(engine,db,webcrypto);
  const sample=await vault.read();
  assert.equal(await db.read(),undefined);
  const one=await vault.save({...sample,age:54,task:'Reading a book',minutes:540,activities:[{name:'Reading a book',minutes:60},{name:'Sleep',minutes:480}]});
  const first=await db.read();
  assert.equal(first.key.extractable,false);
  assert.equal(first.key.algorithm.length,256);
  assert.equal(first.iv.byteLength,12);
  assert.deepEqual(Object.keys(first).sort(),['ciphertext','iv','key','revision','version']);
  assert.deepEqual(await tableVault(engine,db,webcrypto).read(),one);
  await assert.rejects(vault.save(sample),/stale/);
  const attempts=await Promise.allSettled([vault.save({...one,age:32}),vault.save({...one,age:44})]);
  assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);
  const next=await vault.read();
  assert.equal(next.profiles[0].age,next.age);
  assert.notDeepEqual((await db.read()).iv,first.iv);
  for(const patch of [{age:90},{age:0.5},{task:'=formula'},{shape:'hex'},{theme:'green'},
    {minutes:1441},{minutes:540,activities:[{name:'Work',minutes:541}]},
    {minutes:0,activities:[{name:'A',minutes:720},{name:'B',minutes:721}]},
    {activities:[{name:'Same',minutes:270},{name:'Same',minutes:270}]},{active_profile:'unknown'},{profiles:[...next.profiles,...next.profiles]},
    {milestones:[{name:'A',start_date:'2026-02-30',end_date:'',start_week:1,end_week:1}]}]){
    await assert.rejects(vault.save({...next,...patch}));
  }
  const multiple=Array.from({length:100},(_,i)=>({...next.profiles[0],name:'Table '+i}));
  const large=await vault.save({...next,profiles:[...next.profiles,...multiple]});
  assert.equal(large.profiles.length,101);
  const phrase='example test phrase only';
  const file=await vault.backup(large,phrase);
  assert.equal(Buffer.from(file).includes('Reading a book'),false);
  assert.deepEqual(await vault.decode(file,phrase),large);
  await assert.rejects(vault.decode(file,'different test phrase'));
  file[file.length-1]^=1;
  await assert.rejects(vault.decode(file,phrase));
  await assert.rejects(vault.decode(new Uint8Array(10),phrase));
  await assert.rejects(vault.backup(large,'short'));
  const bad=await db.read();
  new Uint8Array(bad.ciphertext)[0]^=1;
  await db.write(bad.revision,bad);
  await assert.rejects(vault.read());
  await assert.rejects(vault.clear(one.revision));
  await vault.clear(large.revision);
  assert.deepEqual(await vault.read(),sample);
  console.log('PASS: Web Crypto, reload, concurrent tabs, schema rejection, 101 profiles, backup authentication, erase');
}
async function interact(temporary){
  const {window:w}=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,
    url:temporary?'file:///preview/app/index.html':'https://memento.test/app/#install'});
  const id=name=>w.document.getElementById(name);
  const db=memory(),images=new Map();
  let download,requests=0;
  Object.assign(w,{TextEncoder,TextDecoder,Blob,Path2D,isSecureContext:true,
    matchMedia:query=>({matches:query.includes('reduced-motion'),addEventListener(){}}),
    IntersectionObserver:class{observe(){}disconnect(){}},
    ResizeObserver:class{observe(){}disconnect(){}},
    fetch:()=>{requests++;throw Error('Unexpected network access')},
    indexedDB:{},mock:db
  });
  Object.defineProperty(w,'crypto',{value:webcrypto});
  Object.assign(w.HTMLDialogElement.prototype,{
    showModal(){this.open=true},close(){this.open=false;this.dispatchEvent(new w.Event('close'))}
  });
  w.HTMLCanvasElement.prototype.getContext=function(){
    if(!images.has(this))images.set(this,createCanvas(this.width,this.height));
    return images.get(this).getContext('2d');
  };
  for(const el of [id('surface'),id('weeks')])Object.defineProperty(el,'clientWidth',{value:320});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.URL.createObjectURL=blob=>{download=blob;return 'blob:test'};
  w.HTMLAnchorElement.prototype.click=()=>{};
  const wait=async predicate=>{
    for(let i=0;i<500;++i){
      if(predicate())return;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    throw Error([id('sync'),id('dataError'),id('error')].map(e=>e.textContent).join(' · '));
  };
  const submit=name=>id(name).dispatchEvent(new w.Event('submit',{cancelable:true}));
  try{
    w.eval(script+'\nfunction tableDatabase(){return Promise.resolve(window.mock)}');
    await wait(()=>id('lived').textContent==='1,820');
    assert.equal(id('webBar').dataset.state,temporary?'temporary':'sample');
    if(temporary)id('install').click();
    await wait(()=>id('installDialog').open);
    id('toData').click();assert.ok(id('dataDialog').open);
    id('dataDialog').close();
    id('customize').click();
    id('age').value=21;id('span').value=130;
    submit('lifeForm');
    assert.ok(!id('estimateReview').hidden);
    assert.equal(await db.read(),undefined);
    id('confirmEstimate').click();
    await wait(()=>id('lived').textContent==='1,092');
    assert.equal(id('weeks').getAttribute('aria-valuemax'),'6760');
    assert.equal(id('webBar').dataset.state,temporary?'temporary':'saved');
    if(temporary){assert.equal(await db.read(),undefined);return}
    const vault=tableVault(engine,db,webcrypto);
    const rev=(await vault.read()).revision;
    id('weeks').dispatchEvent(new w.KeyboardEvent('keydown',{key:'End'}));
    assert.equal(id('weeks').getAttribute('aria-valuenow'),'6760');
    assert.equal((await vault.read()).revision,rev);
    id('data').click();
    const phrase='never use this test passphrase';
    id('secret').value=phrase;id('saveBackup').click();
    assert.match(id('dataError').textContent,/match/);
    id('repeatSecret').value=phrase;id('saveBackup').click();
    await wait(()=>!!download);
    assert.equal(id('secret').value,'');
    id('data').click();
    id('secret').value=phrase;
    Object.defineProperty(id('file'),'files',{value:[download]});
    id('readBackup').click();
    await wait(()=>!id('dataReview').hidden);
    assert.equal((await vault.read()).revision,rev);
    id('confirmData').click();
    await wait(()=>!id('dataDialog').open);
    assert.notEqual((await vault.read()).revision,rev);
    id('data').click();id('forget').click();id('backData').click();
    assert.equal((await vault.read()).age,21);
    assert.equal(requests,0);assert.equal(w.document.cookie,'');
    console.log('PASS: web UI, install, deliberate edits, 6760 weeks, read-only navigation, transfer and cancel');
  }finally{w.close()}
}
async function offline(){
  const listeners={},urls=[],deleted=[];
  const scope='https://memento.test/app/';
  const cache={async addAll(list){urls.push(...list.map(r=>r.url))},match:async url=>url};
  const self={registration:{scope},addEventListener:(event,fn)=>listeners[event]=fn,clients:{claim:async()=>{}}};
  const caches={open:async()=>cache,keys:async()=>['elsewhere','memento-shell-old'],delete:async k=>deleted.push(k)};
  vm.runInNewContext(read('sw.js'),{self,URL,Request,caches});
  for(const name of ['install','activate']){
    let done;listeners[name]({waitUntil:p=>done=p});await done;
  }
  assert.deepEqual(deleted,['memento-shell-old']);
  for(const url of urls){
    assert.ok(url.startsWith(scope));read(url.slice(scope.length)||'index.html');
  }
  const request=(url,method='GET')=>{
    let result;listeners.fetch({request:{url,method},respondWith:p=>result=p});return result;
  };
  assert.equal(await request(scope+'index.html'),scope);
  assert.ok(urls.includes(scope+'app.js'));
  for(const url of [scope+'?x',scope+'profile','https://example.com/',scope+'backup.memento'])
    assert.equal(request(url),undefined);
  assert.equal(request(scope,'POST'),undefined);
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url,'./');assert.equal(manifest.display,'standalone');
  for(const icon of manifest.icons)assert.ok(urls.includes(scope+icon.src));
  console.log('PASS: offline install, scoped updates, manifest icons and private URL exclusions');
}
(async()=>{await encrypted();await interact(false);await interact(true);await offline()})()
  .catch(error=>{console.error(error);process.exitCode=1});
