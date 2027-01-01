'use strict';
function mementoHost(engine,{apply,refresh,show,revision}){
  const el=id=>document.getElementById(id);
  const model=bloodBridge(engine);
  const mode=el('install');
  let db,channel,first=true;
  const session=profile=>model(engine.mm_session,{
    secure:!!window.isSecureContext,file:location.protocol==='file:',crypto:!!window.crypto?.subtle,
    worker:!!navigator.serviceWorker,installed:!!(matchMedia('(display-mode: standalone)').matches||navigator.standalone),
    mobile:/iPhone|iPad|iPod/.test(navigator.userAgent),mac:/Mac/.test(navigator.platform),
    persistent:!!db,sample:profile?.revision===0,first,had_table:revision()>0,install_link:location.hash==='#install'
  });
  const startup=session();
  mode.textContent=startup.install;
  let prompt,installState={installed:startup.installed};
  async function install(event,offer,ticket=-1){
    const ui=model(engine.mm_install_event,{event,state:installState,ticket});
    installState=ui.state;
    if(ui.capture){offer.preventDefault();prompt=offer}
    if(ui.release)prompt=null;
    if(ui.label)mode.textContent=ui.label;
    if(ui.status)el('offline').textContent=ui.status;
    el('installNative').hidden=!ui.show;
    if(ui.prompt){
      try{await prompt.prompt();install('done',null,ui.state.generation)}
      catch{install('failed',null,ui.state.generation)}
    }
  }
  window.addEventListener('beforeinstallprompt',e=>install('offer',e));
  window.addEventListener('appinstalled',()=>install('installed'));
  el('installNative').onclick=()=>install('request');
  mode.onclick=()=>show('installDialog');
  if(startup.register_worker){
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
      .then(()=>navigator.serviceWorker.ready)
      .then(()=>install('ready')).catch(()=>install('unavailable'));
  }else install('unsupported');

  const ready=(async()=>{
    if(startup.open_store){
      try{db=await tableDatabase(indexedDB)}catch{/* storage blocked */}
    }
    if(db){
      try{
        channel=new BroadcastChannel('memento-table-changed');
        channel.onmessage=()=>refresh();
      }catch{/* Window focus also refreshes the table. */}
    }
    el('storageInfo').textContent=session().description;
    el('transfer').hidden=!startup.transfer;
    return tableVault(engine,db,window.crypto);
  })();
  function state(p){
    const plan=session(p);
    if(plan.reload){location.reload();return}
    if(plan.show_install){
      try{history.replaceState(null,'',location.pathname)}catch{}
      requestAnimationFrame(()=>{if(!document.querySelector('dialog[open]'))mode.click()});
    }
    first=false;
    el('customize').hidden=!plan.customize;
    el('webBar').dataset.state=plan.state;
    el('tableState').textContent=plan.status;
    el('webRecovery').hidden=true;
  }
  el('customize').onclick=()=>el('edit').click();
  async function exchange(p){
    const vault=await ready;
    const data=p?await vault.save(p):await vault.read();
    if(p)changed();
    return data;
  }
  function changed(){
    channel?.postMessage('refresh');
    if(db&&navigator.storage?.persist)navigator.storage.persist().catch(()=>{});
  }
  const dialog=el('dataDialog');
  let stateData={serial:0,stage:'idle',expected:0}, pending;
  function send(event,ticket=stateData.serial,fields={},profile=null){
    const ui=model(engine.mm_transfer_event,{...stateData,event,ticket,revision:revision(),...fields});
    if(ui.operation==='ignore')return;
    stateData={serial:ui.serial,stage:ui.stage,expected:ui.expected};
    if(ui.clear)el('file').value=el('secret').value=el('repeatSecret').value='';
    el('dataReview').hidden=!ui.question;
    el('confirmData').disabled=el('readBackup').disabled=el('saveBackup').disabled=ui.busy;
    el('dataError').textContent=ui.issue?window.mementoLocale.t(ui.issue):ui.message;
    if(ui.operation==='refresh')refresh();
    if(ui.operation==='review'){
      el('dataReviewText').textContent=profile
        ?window.mementoLocale.format(ui.question,profile.profiles.length,profile.active_profile,profile.age,profile.span)
        :window.mementoLocale.tr(ui.question);
      el('confirmData').textContent=ui.confirm;
    }
    pending=profile;
    if(ui.focus)el(ui.focus).focus();
    return ui;
  }
  dialog.addEventListener('close',()=>send('reset'));
  el('data').onclick=()=>{send('reset');show('dataDialog')};
  el('toData').onclick=()=>{el('installDialog').close();el('data').click()};
  el('backData').onclick=()=>send('back');
  el('forget').onclick=()=>send('forget');
  for(const id of ['secret','repeatSecret','file'])el(id).oninput=()=>send('edit');
  async function transfer(event){
    const secret=el('secret').value,file=el('file').files[0],profile=pending;
    const ui=send(event,stateData.serial,{trimmed:secret.trim().length,length:secret.length,
      same:secret===el('repeatSecret').value,size:file?.size??-1});
    if(!ui?.busy)return;
    const {serial,expected}=ui;
    try{
      const vault=await ready;
      if(ui.operation==='import'){
        const data=await vault.decode(new Uint8Array(await file.arrayBuffer()),secret);
        send('complete',serial,{},data);
      }else if(ui.operation==='export'){
        const current=await vault.read();
        if(current.revision!==expected)throw Error('stale');
        const bytes=await vault.backup(current,secret);
        if(send('complete',serial)?.operation!=='download')return;
        const link=document.createElement('a');
        link.download='memento-backup.memento';
        link.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        dialog.close();
      }else if(ui.operation==='replace'){
        const result=await vault.save({...profile,revision:expected});
        changed();apply(result);
        if(stateData.serial===serial)dialog.close();
      }else if(ui.operation==='erase'){
        await vault.clear(expected);
        channel?.postMessage('refresh');
        location.reload();
      }
    }catch{send('failed',serial)}
  }
  el('readBackup').onclick=()=>transfer('import');
  el('saveBackup').onclick=()=>transfer('export');
  el('confirmData').onclick=()=>transfer('confirm');
  el('webRecovery').onclick=async()=>{
    if(!db)return;
    try{
      const row=await db.read();
      if(row&&confirm(window.mementoLocale.tr('Delete the unreadable local table and its key? This cannot be undone.'))){
        await db.write(row.revision,null);
        channel?.postMessage('refresh');location.reload();
      }
    }catch{el('sync').textContent='Could not reset web data. Reload and try again.'}
  };
  window.addEventListener('focus',refresh);
  window.addEventListener('pageshow',refresh);
  return {state,exchange,web:true};
}
