(()=>{
  const all=window.MESTO_I18N;
  const names={en:'English',es:'Español',fr:'Français',pt:'Português',ja:'日本語'};
  let pref;
  try{pref=localStorage.getItem('memento.language')}catch{}
  const params=new URLSearchParams(location.search);
  const lang=[params.get('lang'),pref,window.mementoLanguage,...(navigator.languages||[]),navigator.language,'en']
    .map(x=>x?.split('-')[0].toLowerCase()).find(x=>Object.hasOwn(names,x));
  const dict=all[lang],index=Object.keys(names).indexOf(lang)-1;
  document.documentElement.lang=lang;
  const exact=new Map(Object.entries(all.en).map(([k,v])=>[v,dict[k]]));
  if(index>=0)for(const [key,values] of Object.entries(all.phrases))exact.set(key,values[index]);
  const tr=value=>lang==='en'?value:exact.get(value)??exact.get(value.replaceAll('’',"'"))??value;
  const t=(k,...args)=>(dict[k]||all.en[k]||k).replace(/\{(\d+)\}/g,(_,n)=>args[n]??'');
  const format=(text,...args)=>tr(text).replace(/\{(\d+)\}/g,(_,n)=>args[n]??'');
  window.mementoLocale={lang,tr,t,format};
  const holder=document.querySelector('.mast nav,.bar nav,.hg-page main');
  if(holder){
    const select=document.createElement('select');
    select.className='language';
    select.setAttribute('aria-label',tr('Language'));
    for(const [key,name] of Object.entries(names))select.add(new Option(name,key));
    select.value=lang;
    select.onchange=async()=>{
      if(document.querySelector('#webBar[data-state="temporary"]') &&
          !window.confirm(tr('Changing the language reloads this temporary table. Unsaved changes will be lost. Continue?'))){
        select.value=lang;
        return;
      }
      const url=new URL(location.href);
      let saved=false;
      try{localStorage.setItem('memento.language',select.value);saved=true}catch{}
      const native=window.mementoLanguageHost;
      if(native){
        await native.postMessage(select.value);
        location.reload();
        return;
      }
      if(saved)url.searchParams.delete('lang');
      else url.searchParams.set('lang',select.value);
      if(url.href===location.href)location.reload();
      else location.replace(url.href);
    };
    holder.prepend(select);
  }
  if(location.protocol==='file:'&&(pref||params.has('lang'))){
    for(const a of document.querySelectorAll('a[href]')){
      if(a.protocol!=='file:'||a.pathname===location.pathname||!a.pathname.endsWith('.html'))continue;
      const link=new URL(a.href);
      link.searchParams.set('lang',lang);
      a.href=link.href;
    }
  }
  if(lang==='en')return;
  function localize(el){
    if(!el||el.closest('script,style,code,kbd,.language,#activeProfile,#profilesList strong,#profilesList b,#tip,#summary,#projection,#savedTasks,#estimateReviewText,#dataReviewText'))return;
    for(const node of el.childNodes)if(node.nodeType===3){
      const value=node.data.trim();
      const translated=tr(value);
      if(value&&translated!==value)node.data=node.data.replace(value,()=>translated);
    }
    for(const attr of ['aria-label','title','alt','placeholder']){
      const text=el.getAttribute(attr);
      if(!text)continue;
      const label=tr(text)===text&&text.startsWith('Close ')?tr('Close'):tr(text);
      if(text!==label)el.setAttribute(attr,label);
    }
  }
  document.querySelectorAll('body *,title').forEach(localize);
  const profile=document.querySelector('#profileButton');
  if(profile)profile.firstChild.data=t('profilesNav','');
  const observer=new MutationObserver(records=>{
    observer.disconnect();
    for(const r of records){
      localize(r.target);
      for(const n of r.addedNodes)if(n.nodeType===1){localize(n);n.querySelectorAll('*').forEach(localize)}
    }
    watch();
  });
  function watch(){if(window.document?.body)observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','title']})}
  watch();
})();
