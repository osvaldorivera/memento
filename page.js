'use strict';
const $ = id => document.getElementById(id);
const integer = field => Number.isInteger(field.valueAsNumber) && field.validity.valid ? field.valueAsNumber : -1;
const {lang,tr,t:msg}=window.mementoLocale;
const fmt = n => n.toLocaleString(lang==='en'?'en-US':lang);
const ratio = n => fmt(n / 10) + '%';

try {
  const bytes = Uint8Array.from(atob(bloodBytes), ch => ch.charCodeAt(0));
  const engine = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  engine.__wasm_call_ctors?.();
  // Only the unbundled development document has empty control slots.
  for(const slot of document.querySelectorAll('template[data-controls]')){
    slot.innerHTML=bloodBridge(engine)(engine.mm_controls,undefined,()=>[Number(slot.dataset.controls)],32768,'text');
    slot.replaceWith(slot.content);
  }
  start(engine);
} catch (error) {
  $('failure').hidden = false;
  $('sync').textContent = $('failure').textContent;
  console.error(error);
}

function start(b) {
  const panel = $('panel'), canvas = $('weeks'), tip = $('tip'), ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const defaults = {age: b.mm_default_age(), span: b.mm_default_span()};
  let {age, span} = defaults;
  let activities=[], minutes = 0, task = 'Sleep', theme = 'blood-red', shape = 'circle', milestones = [];
  let activeProfile='default', profiles=[], directory=null;
  let revision = -1, openedAt = -1;
  const status = $('sync');
  const main = document.querySelector('main');
  function note(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function apply(p) {
    adapter.state?.(p);
    if (p.revision !== revision) {
      ({age, span, minutes, task, revision} = p);
      theme = p.theme === 'passive-blue' ? 'passive-blue' : 'blood-red';
      shape = p.shape === 'square' ? 'square' : 'circle';
      activities = p.activities || [];
      milestones = Array.isArray(p.milestones) ? p.milestones : [];
      activeProfile = typeof p.active_profile === 'string' ? p.active_profile : 'default';
      directory = null;
      profiles = Array.isArray(p.profiles) ? p.profiles : [];
      $('activeProfile').textContent=activeProfile;
      document.documentElement.dataset.theme = theme;
      $('theme').value = theme;
      $('shape').value = shape;
      main.hidden = false;
      update();
    }
    $('edit').disabled = false;
  }
  const bloodResult=bloodBridge(b);
  function snapshot(includeSaved=true) {
    return {age,span,minutes,task,activities,theme,shape,milestones,active_profile:activeProfile,profiles:includeSaved?profiles:[],revision};
  }
  let syncState={};
  function sync(event,dialog='',request={}){
    const plan=bloodResult(b.mm_sync_event,{event,dialog,state:syncState,revision,opened:openedAt,
      web:!!web,hidden:!!document.hidden,ticket:request.ticket,expected:request.expected});
    syncState=plan.state;
    if(plan.refresh)setTimeout(refresh,0);
    return plan;
  }
  function refresh(){return exchangeTable('read')}
  function commit(edit,dialog){return exchangeTable('write',dialog,edit)}
  async function exchangeTable(event,dialog,edit){
    const start=sync(event,dialog);
    if(start.operation==='ignore')return;
    let result,ui;
    try{
      const payload=edit?bloodResult(b.mm_edit,snapshot(),encode=>encode({...edit,revision:start.expected})):undefined;
      result=await exchange(payload);
      ui=sync(edit?'saved':'loaded',dialog,start);
    }catch{ui=sync(edit?'rejected':'failed',dialog,start)}
    if(ui.operation==='ignore')return;
    if(ui.operation==='apply')apply(result);
    if(ui.errorForm)$(ui.errorForm).querySelector('[role=alert]').textContent=ui.message;
    else note(ui.message);
    if(ui.recovery)$('webRecovery').hidden=false;
    if(ui.close)$(ui.close).close();
    if(ui.focus)$(ui.focus).focus();
  }
  let cols, total, lived, sx, sy, radius, dots, selected, pointing = -1;
  let paused = reduced.matches, frame = 0, elapsed = 0, last = 0, visible = true;
  function swatch(i){
    const chip=document.createElement('i');
    chip.className='allocationDot';
    chip.style.backgroundColor=plan.colors[4+i%6];
    chip.setAttribute('aria-hidden','true');
    return chip;
  }
  const activityLine=item=>msg('activityLine',item.name,fmt(item.minutes),fmt(item.end-item.first));
  function legend(){
    const box=$('projection');
    box.replaceChildren();
    if(!minutes)return;
    plan.allocation.forEach((item,i)=>{
      const entry=document.createElement('span');
      entry.append(swatch(i),document.createTextNode(activityLine(item)));
      box.append(entry);
    });
  }

  function update() {
    total = b.mm_weeks(span);
    lived = b.mm_weeks(age);
    selected = lived;
    pointing = -1;
    $('lived').textContent = fmt(lived);
    $('left').textContent = fmt(b.mm_remaining(age, span));
    $('percent').textContent = ratio(b.mm_percent(age, span));
    $('summary').textContent = lang!=='en'?msg('summary',age,fmt(total),span):`Age ${age}   ·   ${fmt(total)} weeks in ${span} years`;
    $('overlay').hidden = !minutes;
    $('remove').setAttribute('aria-label',msg('hideStack'));
    canvas.setAttribute('aria-valuemax', total);
    layout();
  }

  const fields=6;
  let board=0, animation=0, capacity=0;
  let layers, plan;
  function layout() {
    if (revision < 0) return;
    const width = $('surface').clientWidth;
    if (!width) return;
    const available = window.innerHeight - $('surface').getBoundingClientRect().top - 24;
    const bytes=(total*(fields+4)+2)*8;
    if(bytes>capacity){
      const next=b.blood_alloc(bytes,16)>>>0;
      if(!next)throw Error('Board allocation failed');
      if(board)b.blood_free(board,capacity);
      board=next;
      capacity=bytes;
    }
    animation=board+total*fields*8;
    plan=bloodResult(b.mm_layout,{age,span,minutes,task,activities,theme,milestones},
      ()=>[width,available,panel.classList.contains('expanded'),board,total*fields],32768+activities.length*384);
    legend();
    ({cols,sx,sy,radius}=plan);
    const {height}=plan;
    const data=new Float64Array(b.memory.buffer,board,total*fields);
    layers=plan.colors.map(()=>new Path2D());
    const brackets=layers[10];
    for(const {edge,inner,top,bottom} of plan.brackets){
      brackets.moveTo(inner,top);
      brackets.lineTo(edge,top);
      brackets.lineTo(edge,bottom);
      brackets.lineTo(inner,bottom);
    }
    const dpr = Math.min(3, Math.max(1, devicePixelRatio));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.height = height + 'px';
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    $('ages').replaceChildren(...plan.ticks.map(({age,y})=>{
      const tick=document.createElement('span');
      tick.textContent=age+' '+tr('yrs');
      tick.style.top=y+'px';
      return tick;
    }));
    dots = Array.from({length: total}, (_, i) => {
      const k=i*fields;
      const x=data[k], y=data[k+1], state=data[k+2], mark=data[k+3];
      const path=layers[data[k+4]];
      const r = radius;
      if (shape === 'square') path.rect(x - r, y - r, r * 2, r * 2);
      else { path.moveTo(x + r, y); path.arc(x, y, r, 0, 2 * Math.PI); }
      return {x,y,state,mark,milestones:data[k+5]};
    });
    const {x,y}=dots[lived], r=plan.ring;
    const ring=new Path2D();
    if(shape==='square')ring.rect(x-r,y-r,r*2,r*2);
    else ring.arc(x,y,r,0,2*Math.PI);
    layers.push(ring);
    inspect();
  }

  function drawPasses(g,passes,glow=0){
    g.save();
    for(const {path,color,width,glow:lit} of passes){
      g.shadowBlur=lit?glow:0;
      g.shadowColor=g.strokeStyle=g.fillStyle=plan.colors[color];
      if(width){
        g.lineWidth=width;
        g.stroke(layers[path]);
      }else g.fill(layers[path]);
    }
    g.restore();
  }

  // Geometry and material batches stay fixed until the next layout.
  function paint(g, time, focus = -1) {
    drawPasses(g,plan.base);
    const count=2+total*4;
    const animated=time!==null && b.mm_board_animation(board,total*fields,
      canvas.clientWidth,canvas.clientHeight,radius,time,focus,animation,count);
    let glow=0;
    if(animated){
      const commands=new Float64Array(b.memory.buffer,animation,count);
      glow=commands[0];
      g.save();
      g.fillStyle=plan.colors[0];
      for(let k=2,end=2+commands[1]*4;k<end;k+=4){
        const x=commands[k],y=commands[k+1],r=commands[k+2];
        g.globalAlpha=commands[k+3];
        if(shape==='square')g.fillRect(x-r,y-r,r*2,r*2);
        else { g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fill(); }
      }
      g.restore();
    }
    g.save();
    g.lineCap='round';
    drawPasses(g,plan.accents,glow);
    g.restore();
    if (focus >= 0) {
      const {x, y} = dots[focus];
      g.strokeStyle = '#fff';
      g.lineWidth = 1.5;
      g.strokeRect(x - radius - 2, y - radius - 2, 2 * radius + 4, 2 * radius + 4);
    }
  }

  function draw() {
    if (!dots) return;
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    paint(ctx, paused ? null : elapsed, tip.hidden ? -1 : pointing >= 0 ? pointing : selected);
  }

  function tick(now) {
    const delta=b.mm_board_delta(last,now);
    if (delta >= 0) {
      elapsed += delta;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function interact(event,index=-1,key=''){
    return bloodResult(b.mm_interact,{
      event,index,key,selected:selected??0,pointing,total:total??0,lived:lived??0,cols:cols??1,
      paused,visible,expanded:panel.classList.contains('expanded'),hidden:document.hidden,
      dialog:!!document.querySelector('dialog[open]'),reduced:reduced.matches
    });
  }
  function schedule(event){
    const ui=interact(event?.type==='change'?'preference':event?.type==='click'?'motion':'schedule');
    paused=ui.paused;
    cancelAnimationFrame(frame);
    last=0;
    $('motion').setAttribute('aria-label',ui.motion_title);
    $('motion').querySelector('span').textContent=ui.motion_title;
    $('motionIcon').setAttribute('d',ui.motion_path);
    draw();
    if(ui.animate)frame=requestAnimationFrame(tick);
  }

  function describe(i) {
    const state = ['Lived', 'This week', 'Estimated remaining'][dots[i].state];
    const events = milestones.flatMap(({name}, bit) => dots[i].milestones & (1 << bit) ? [name] : []);
    return `${tr('Age')} ${b.mm_age(i)} · ${tr('Week')} ${b.mm_week(i)} · ${tr(state)}` + (dots[i].mark ? ' · '+window.mementoLocale.format('{0} equivalent',plan.allocation[dots[i].mark-1].name) : '') + (events.length ? ` · ${events.join(', ')}` : '');
  }

  function inspect() {
    canvas.setAttribute('aria-valuenow', selected + 1);
    canvas.setAttribute('aria-valuetext', describe(selected));
    tip.hidden = pointing < 0 && document.activeElement !== canvas;
    if (!tip.hidden) {
      const i = pointing < 0 ? selected : pointing;
      const {x, y} = dots[i];
      tip.textContent = describe(i);
      tip.style.left = b.mm_tooltip_left(x,tip.offsetWidth,canvas.clientWidth) + 'px';
      tip.style.top = b.mm_tooltip_top(y,tip.offsetHeight) + 'px';
    }
    draw();
  }
  function pick(e) {
    const box = canvas.getBoundingClientRect();
    return b.mm_hit((e.clientX - box.left) / sx, (e.clientY - box.top) / sy, cols, total);
  }
  function navigate(ui,e){
    if(!ui.handled)return;
    e?.preventDefault();
    e?.stopPropagation();
    ({selected,pointing}=ui);
    if(ui.focus==='canvas')canvas.focus({preventScroll:true});
    inspect();
    if(ui.focus==='blur')canvas.blur();
    if(ui.focus==='scroll')tip.scrollIntoView({block:'nearest'});
  }
  canvas.onpointermove=e=>{
    if(e.pointerType!=='touch')navigate(interact('move',pick(e)));
  };
  canvas.onpointerleave=canvas.onblur=()=>navigate(interact('leave'));
  canvas.onclick=e=>navigate(interact('click',pick(e)));
  canvas.onfocus=inspect;
  canvas.onkeydown=e=>navigate(interact('key',-1,e.key),e);
  $('motion').onclick=schedule;
  reduced.addEventListener('change',schedule);
  document.addEventListener('visibilitychange',schedule);
  function expandTable(ui){
    if(!ui.handled)return;
    panel.classList.toggle('expanded',ui.expanded);
    const expand=$('expand');
    expand.setAttribute('aria-expanded',ui.expanded);
    expand.title=ui.expand_title;
    expand.setAttribute('aria-label',ui.expand_title);
    expand.querySelector('path').setAttribute('d',ui.expand_path);
    document.querySelector('header').inert=ui.expanded;
    adapter.expanded?.(ui.expanded);
    document.querySelector('.hero').inert=ui.expanded;
    layout();
  }
  $('expand').onclick=()=>expandTable(interact('expand'));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape')expandTable(interact('dismiss'));
  });

  function show(id) {
    openedAt = revision;
    const preview=!!adapter.previewDialog?.($(id));
    const ui=bloodResult(b.mm_dialog,id,()=>[preview]);
    if(ui.clear)$(ui.clear).textContent='';
    switch(ui.initialize){
      case 'settings':settings('open');break;
      case 'profiles':$('profilesSearch').value='';renderProfiles();break;
      case 'marks':renderMilestones();previewMilestone();break;
      case 'tasks':renderTasks();break;
    }
    if(ui.modal)$(ui.id).showModal();
    schedule();
    if(ui.focus)$(ui.focus).focus();
  }
  for(const button of document.querySelectorAll('button[aria-haspopup="dialog"][aria-controls]')){
    button.onclick=()=>show(button.getAttribute('aria-controls'));
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.onclose = schedule;
  }
  const headerGlass = $('headerGlass');
  if (headerGlass) {
    let playing=false;
    function mark(action){
      const ui=bloodResult(b.mm_header_mark,{playing,hidden:!!document.hidden,reduced:reduced.matches},()=>[action]);
      playing=ui.playing;
      headerGlass.classList.toggle('running',ui.running);
      headerGlass.setAttribute('aria-label',tr(ui.label));
    }
    headerGlass.onclick=()=>mark(1);
    reduced.addEventListener('change',()=>mark(0));
    document.addEventListener('visibilitychange',()=>mark(2));
    mark(0);
  }
  document.querySelector('.closeHelp').onclick = () => $('help').close();
  function clearError(form) {
    form.querySelector('[role=alert]').textContent = '';
    form.querySelectorAll('input').forEach(field => field.removeAttribute('aria-invalid'));
  }
  function invalid(field, msg) {
    field.form.querySelector('[role=alert]').textContent = msg;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }
  let pendingEstimate=null;
  function settings(event){
    const ui=bloodResult(b.mm_settings_event,{
      event,revision,current:{action:'settings',age,span,theme,shape},
      fields:{action:'settings',age:integer($('age')),span:integer($('span')),theme:$('theme').value,shape:$('shape').value},
      reviewed:pendingEstimate??{action:''}
    });
    pendingEstimate=null;
    $('estimateReview').hidden=true;
    clearError($('lifeForm'));
    if(ui.operation==='commit')return commit(ui.values,'settings');
    if(ui.operation==='invalid')return invalid($(ui.focus),msg(ui.error));
    if(ui.operation==='fill')for(const id of ['age','span','theme','shape'])$(id).value=ui.values[id];
    if(ui.focus)$(ui.focus).focus();
  }
  $('settings').addEventListener('close',()=>settings('close'));
  $('lifeForm').oninput=()=>settings('input');
  $('reset').onclick=()=>settings('reset');
  function formEvent(id,intent){
    const event={form:id,intent,revision:openedAt};
    if(id==='milestoneForm')event.today=todayISO();
    if(id==='taskForm')event.original=editing;
    for(const field of $(id).querySelectorAll('input,select')){
      event[field.id]=field.type==='number'?integer(field):field.value;
    }
    return bloodResult(b.mm_form_event,snapshot(id==='profileForm'),encode=>encode(event),8192);
  }
  for(const id of ['lifeForm','profileForm','taskForm','milestoneForm']){
    $(id).onsubmit=e=>{
      e.preventDefault();
      const {operation,dialog,edit,review}=formEvent(id,'submit');
      if(operation==='invalid')return invalid($(review.field),feedback(review));
      if(operation==='save')return commit(edit,dialog);
      if(operation==='confirm'){
        pendingEstimate=edit;
        $('estimateReviewText').textContent=msg('estimateChange',age,span,edit.age,edit.span,msg(review.message));
        $('estimateReview').hidden=false;
        $('confirmEstimate').focus();
      }
    };
  }
  $('cancelEstimate').onclick=()=>settings('back');
  $('confirmEstimate').onclick=()=>settings('confirm');

  function renderList({list,dialog,rows,empty,query}){
    const target=$(list), node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
    target.replaceChildren();
    if(!rows.length&&empty)target.append(Object.assign(node('li',query?msg(empty,query):tr(empty)),{className:query||list==='profilesList'?'empty':''}));
    for(const {name,detail,numbers,buttons,swatch:index} of rows){
      const row=document.createElement('li');
      if(index>=0)row.append(swatch(index));
      if(detail==='milestoneRow')row.append(node('span',msg(detail,name,...numbers)));
      else{
        const meta=document.createElement(index>=0?'span':'div');
        meta.append(node('strong',name));
        if(index<0)meta.append(document.createElement('br'));
        meta.append(node(index>=0?'small':'span',msg(detail,...(index>=0?numbers.map(n=>fmt(n)):numbers))));
        row.append(meta);
      }
      for(const {action,caption,accessible,disabled} of buttons){
        const edit=action==='edit', button=node('button',edit?msg(caption):tr(caption));
        button.type='button'; button.disabled=disabled;
        button.setAttribute('aria-label',disabled?tr(accessible):edit?msg(accessible)+' '+name:msg(accessible,name));
        button.onclick=()=>edit?editTask(name):commit({action,name},dialog);
        row.append(button);
      }
      target.append(row);
    }
  }
  function renderProfiles(){
    directory??=bloodResult(b.mm_directory,snapshot());
    renderList(bloodResult(b.mm_search,directory,encode=>encode($('profilesSearch').value),1048576));
  }
  $('profilesSearch').oninput=renderProfiles;
  $('profileForm').oninput=()=>clearError($('profileForm'));
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function previewMilestone() {
    const {operation,review}=formEvent('milestoneForm','preview');
    const point=i=>msg('descriptionLine',b.mm_age(i),b.mm_week(i));
    $('milestonePreview').textContent=operation==='clear'?'':feedback(review)||msg(operation,point(review.first),point(review.last));
  }
  function renderMilestones(){
    renderList(bloodResult(b.mm_list,milestones,()=>[1,false],1048576));
  }
  $('milestoneForm').oninput=previewMilestone;
  let editing='';
  function feedback({message,first}){
    return message?msg(message,fmt(first)):'';
  }
  function preview(){
    clearError($('taskForm'));
    const {operation,review}=formEvent('taskForm','preview');
    $('preview').textContent=operation==='clear'?'':feedback(review)||msg(operation,fmt(review.last-review.first),fmt(lived));
  }
  function editTask(name='',minutes=0){
    const draft=bloodResult(b.mm_draft,plan.allocation,encode=>[...encode(name),minutes]);
    editing=draft.original;
    $('task').value=draft.suggested?tr(draft.name):draft.name;
    $('minutes').value=draft.minutes||'';
    $('saveTask').textContent=msg(draft.label);
    $('cancelTask').hidden=!draft.cancel;
    preview();
    if($('tasks').open&&!$('tasks').inert)$('task').focus();
  }
  function renderTasks(){
    const ui=bloodResult(b.mm_list,plan.allocation,()=>[2,minutes>0],1048576);
    renderList(ui);
    $('dailyBudget').textContent=msg('dailyAvailable',fmt(plan.available));
    $('toggleStack').hidden=!ui.toggle;
    $('toggleStack').textContent=msg(ui.toggleLabel);
    $('toggleStack').onclick=()=>commit({action:ui.toggle},ui.dialog);
    editTask();
  }
  $('cancelTask').onclick=()=>editTask();
  for(const choice of document.querySelectorAll('[data-min]')){
    choice.onclick=()=>{
      editTask(choice.textContent,Number(choice.dataset.min));
      if(!$('tasks').inert)$('minutes').focus();
    };
  }
  $('taskForm').oninput=preview;
  $('remove').onclick = () => commit({action:'off'});

  function csvBlob(mime) {
    return bloodResult(b.mm_table_csv,snapshot(false),undefined,1048576,mime);
  }

  function pngBlob() {
    const image = document.createElement('canvas');
    const {zoom,print}=plan;
    image.width=print.width;
    image.height=print.height;
    const g=image.getContext('2d');
    g.fillStyle=print.paper;
    g.fillRect(0,0,image.width,image.height);
    const labels={
      metrics:()=>window.mementoLocale.format('Age {0} · {1} weeks lived · {2} left in a {3}-year estimate',age,fmt(lived),fmt(total-lived),span),
      years:i=>i+' '+tr('yrs'), more:i=>'… +'+fmt(i),
      activityLine:i=>activityLine(plan.allocation[i])
    };
    for(const {font,color,key,item,x,y,width} of print.labels){
      g.font=font;
      g.fillStyle=color;
      g.fillText(labels[key]?.(item)??msg(key),x,y,width);
    }
    g.translate(print.left,print.top);
    g.scale(zoom,zoom);
    paint(g,null);
    return new Promise(resolve => image.toBlob(resolve));
  }

  async function download(ext) {
    if ($('csv').disabled) return;
    const host=adapter.exporter;
    const command=(event,size=0)=>bloodResult(b.mm_export_plan,event,encode=>[...encode(ext),!!host,size]);
    let ui=command('begin');
    if(!ui.busy)return;
    $('csv').disabled=$('png').disabled=true;
    $('saveError').textContent='';
    try {
      const blob=ui.operation==='table'?csvBlob(ui.mime):await pngBlob();
      ui=command('ready',blob?.size||0);
      if(ui.operation==='picker'){
        const data=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result.split(',')[1]);
          reader.onerror=reader.onabort=()=>reject(reader.error);
          reader.readAsDataURL(blob);
        });
        ui=command(await host.postMessage({ext:ui.extension,data})?'saved':'cancel');
      }else if(ui.operation==='download'){
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);
        link.download=ui.filename;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        ui=command('saved');
      }
    }catch{ui=command('failed')}
    $('csv').disabled=$('png').disabled=ui.busy;
    $('saveError').textContent=ui.message;
    if(ui.operation==='close')$('exports').close();
  }
  $('csv').onclick = () => download('csv');
  $('png').onclick = () => download('png');
  main.hidden = true;
  $('edit').disabled = true;
  const adapter=mementoHost(b,{apply,refresh,show,revision:()=>revision});
  if (!adapter) {
    note('Open memento.app to see your Mac table or visit https://memento.observer/app/ for the web app.');
    return;
  }
  const {exchange,web}=adapter;
  refresh();
  if(!web)setInterval(refresh, 1500);
  document.addEventListener('visibilitychange', refresh);
  const surface = $('surface');
  let measuredWidth = surface.clientWidth;
  new ResizeObserver(() => {
    const width = surface.clientWidth;
    if (width === measuredWidth) return;
    measuredWidth = width;
    layout();
  }).observe(surface);
  window.addEventListener('resize', layout);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(panel);
  schedule();
}
