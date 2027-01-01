'use strict';
// Only the encrypted record, its random revision and a non-extractable
// CryptoKey are persisted. All cryptography is supplied by Web Crypto.
function tableDatabase(factory) {
  return new Promise((resolve,reject)=>{
    const request=factory.open('memento-tables',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('local');
    request.onerror=request.onblocked=()=>reject(Error('Cannot open local data'));
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      // Encrypt outside the transaction. Compare and replace inside one
      // readwrite transaction so two tabs cannot silently lose an edit.
      function run(expected,next,slot='tables') {
        return new Promise((done,fail)=>{
          const write=expected!==undefined;
          const tx=db.transaction('local',write?'readwrite':'readonly');
          const store=tx.objectStore('local');
          const read=store.get(slot);
          let conflict=false;
          tx.onabort=()=>fail(Error(conflict?'stale':'storage'));
          tx.oncomplete=()=>done(read.result);
          read.onsuccess=()=>{
            if(!write)return;
            if(slot==='tables'&&(read.result?.revision??0)!==expected){conflict=true;tx.abort();return}
            if(next)store.put(next,slot);
            else store.delete(slot);
          };
        });
      }
      resolve({read:()=>run(),write:run,link:()=>run(undefined,null,'connection'),
        setLink:link=>run(0,link,'connection')});
    };
  });
}

function tableVault(engine,db,crypto) {
  const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
  const model=bloodBridge(engine),layout=model(engine.mm_vault_layout);
  const magic=encoder.encode(layout.magic);
  const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
  const aad=revision=>encoder.encode(layout.domain+revision);
  const gcm=(iv,additionalData)=>({name:'AES-GCM',iv,additionalData,tagLength:128});
  const sample=()=>model(engine.mm_sample,undefined,undefined,1024);
  const normalize=profile=>model(engine.mm_profile,profile);
  let session=sample();
  async function read(){
    if(!db)return session;
    const record=await db.read();
    if(!record)return sample();
    return openRecord(record);
  }
  async function openRecord(record){
    const {key,iv,revision,ciphertext}=record;
    if(typeof revision!=='number'||typeof record.version!=='number'||!engine.mm_record_valid(record.version,revision,
      !key.extractable&&key.algorithm.name==='AES-GCM',key.algorithm.length,iv.byteLength,ciphertext.byteLength))throw Error('format');
    const raw=await crypto.subtle.decrypt(gcm(iv,aad(revision)),key,ciphertext);
    const profile=normalize(JSON.parse(decoder.decode(raw)));
    if(profile.revision!==revision)throw Error('invalid');
    return profile;
  }
  async function save(input){
    const record=db?await db.read():session;
    const entropy=db?bytes(6).reduce((a,v)=>a*256+v,0):0;
    const revision=engine.mm_write_revision(record?.revision??0,input.revision,entropy,!!db);
    if(revision<0||typeof input.revision!=='number')throw Error('stale');
    const profile=normalize({...input,revision});
    if(!db)return session=profile;
    const key=record?.key??await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=bytes(layout.ivBytes);
    const ciphertext=await crypto.subtle.encrypt(gcm(iv,aad(revision)),key,encoder.encode(JSON.stringify(profile)));
    await db.write(input.revision,{version:layout.version,key,iv,revision,ciphertext});
    return profile;
  }
  async function backupKey(passphrase,salt) {
    if(engine.mm_transfer_policy(0,passphrase.trim().length,passphrase.length,true,0))throw Error('passphrase');
    const base=await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:layout.iterations,salt},
      base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function backup(profile,passphrase){
    const salt=bytes(layout.nonce-layout.salt),iv=bytes(layout.ivBytes),key=await backupKey(passphrase,salt);
    const raw=encoder.encode(JSON.stringify(normalize(profile)));
    const ciphertext=await crypto.subtle.encrypt(gcm(iv,magic),key,raw);
    const file=new Uint8Array(layout.payload+ciphertext.byteLength);
    file.set(magic);file.set(salt,layout.salt);file.set(iv,layout.nonce);file.set(new Uint8Array(ciphertext),layout.payload);
    return file;
  }
  async function decode(file,passphrase){
    if(!engine.mm_envelope_valid(file.length,magic.every((v,i)=>file[i]===v)))throw Error('format');
    const key=await backupKey(passphrase,file.slice(layout.salt,layout.nonce));
    const raw=await crypto.subtle.decrypt(gcm(file.slice(layout.nonce,layout.payload),magic),key,file.slice(layout.payload));
    return normalize(JSON.parse(decoder.decode(raw)));
  }
  async function clear(revision){
    if(db)await db.write(revision,null);
    else session=sample();
  }
  return {read,openRecord,save,backup,decode,clear,normalize,persistent:!!db};
}
