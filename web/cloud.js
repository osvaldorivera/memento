'use strict';
// Only the IV and authenticated ciphertext leave this device. The
// non-exportable device key is never passed to fetch or serialized.
function cloudTable(db,vault,request,locks){
  const endpoint='https://memento.observer/api/table';
  const conflict=()=>{throw Error('conflict')};
  const run=fn=>locks.request('memento-cloud',fn);
  async function call(method,headers={},body){
    const result=await request(endpoint,{method,headers:{'X-Memento-Web':'1',...headers},body,
      credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
      referrerPolicy:'origin',signal:AbortSignal.timeout(12000)});
    if(result.status===409)conflict();
    if(result.status===401)throw Error('expired');
    if(!result.ok&&!(method==='GET'&&result.status===404))throw Error('unavailable');
    return result;
  }
  async function sync(enable=false){
    const row=await db.read();
    let link=await db.link();
    if(!link&&!enable)return 'off';
    if(!link){
      if(!row)throw Error('empty');
      await call('POST');
      link={key:row.key,revision:0};
    }
    const remote=await call('GET');
    const version=remote.status===404?0:Number(remote.headers.get('X-Memento-Revision'));
    if(!Number.isSafeInteger(version)||version<0||(!version&&remote.ok))conflict();
    if(version&&row?.revision===version){
      // A lost success response can be retried without replacing the record.
      const payload=new Uint8Array(await remote.arrayBuffer());
      const local=pack(row);
      if(payload.length!==local.length||!payload.every((value,i)=>local[i]===value))conflict();
      if(link.pending||link.revision!==version)await db.setLink({key:link.key,revision:version});
      return 'saved';
    }
    if(!row){
      if(!version||(version!==link.revision&&version!==link.pending))conflict();
      const payload=await remote.arrayBuffer();
      if(payload.byteLength<29||payload.byteLength>1048604)conflict();
      const restored={version:1,key:link.key,revision:version,iv:new Uint8Array(payload,0,12),ciphertext:payload.slice(12)};
      await vault.openRecord(restored);
      await db.write(0,restored);
      await db.setLink({key:link.key,revision:version});
      return 'restored';
    }
    // Never replace a different table when a tab has stale state.
    if(version!==link.revision&&version!==link.pending)conflict();
    // Persist consent and the in-flight revision before the request. A lost
    // success response must be recoverable even if another local edit follows.
    await db.setLink({key:row.key,revision:version,pending:row.revision});
    await call('PUT',{'Content-Type':'application/octet-stream','X-Memento-Base':String(version),
      'X-Memento-Revision':String(row.revision)},pack(row));
    await db.setLink({key:row.key,revision:row.revision});
    return 'saved';
  }
  function pack(row){
    const body=new Uint8Array(row.ciphertext.byteLength+12);
    body.set(row.iv);body.set(new Uint8Array(row.ciphertext),12);
    return body;
  }
  async function stop(){
    const link=await db.link();
    if(!link)return;
    const remote=await call('GET');
    if(remote.ok){
      const revision=Number(remote.headers.get('X-Memento-Revision'));
      if(!revision||(revision!==link.revision&&revision!==link.pending))conflict();
      await call('DELETE',{'X-Memento-Base':String(revision)});
    }
    await db.setLink(null);
  }
  return {sync:enable=>run(()=>sync(enable)),stop:()=>run(stop),
    disconnectExpired:()=>run(async()=>{
      try{await call('GET')}catch(error){
        if(error.message!=='expired')throw error;
        return db.setLink(null);
      }
      conflict();
    }),
    erase:revision=>run(async()=>{
      if((await db.read())?.revision!==revision)conflict();
      await stop();await vault.clear(revision);
    })};
}
