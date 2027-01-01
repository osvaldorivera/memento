// The only inputs are the studio clock, lighting, view angle and Blood's
// independent chamber model. The viewer never receives profile data.
function installHourglass(b, shader, host, blue=false, preference) {
  const get=id=>host.querySelector('#hg-'+id);
  const stage=get('stage'), play=get('play'), lighting=get('light'), mode=get('mode');
  const flip=get('flip');
  const hero=stage.hasAttribute('data-closeup');
  const dock=document.getElementById('openGlass'), smallPlay=document.getElementById('glassMotion');
  const buttons=[mode,document.getElementById('glassMode')].filter(Boolean);
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const limited=b.mm_device_limit(!!navigator.connection?.saveData,navigator.deviceMemory||0,navigator.hardwareConcurrency||0);
  const key='memento.hourglass.3d';
  const store=preference || (value=>{
    if(value) localStorage.setItem(key,value);
    try{return localStorage.getItem(key)}catch{return 'auto'}
  });
  let canvas=get('glass'), target=stage;
  let frame=0, previous=null;
  let gpu=null, dirty=true, pending=Promise.resolve();
  const uniforms={resolution:{value:null}};
  for (const key of ['uAngle','uTilt','uTop','uBottom','uFront','uClock','uBlue']) uniforms[key]={value:0};
  uniforms.uHero={value:hero?1:0};
  const action={reset:0,toggle:1,motion:2,flip:3,enable:4,key:5,visible:6,suspend:7,move:8,down:10,drag:11,roll:12,up:13,light:14,unsaved:15};
  // One Blood frame for the viewer lifetime. Refresh the view after WASM memory growth.
  const count=b.mm_studio_len(), ptr=b.blood_alloc(count*8,16)>>>0;
  if(!ptr)throw Error('Studio allocation failed');
  b.mm_studio_init(ptr,count,hero,media.matches);
  let state=new Float64Array(b.memory.buffer,ptr,count);
  function values(){
    if(state.buffer!==b.memory.buffer)state=new Float64Array(b.memory.buffer,ptr,count);
    return state;
  }
  const turning=()=>values()[21]>=0;
  const paused=()=>values()[22]===1;
  const dispatch=(event,value=0,x=0,y=0)=>b.mm_viewer_event(ptr,count,event,value,x,y);
  const output=b.blood_alloc(2048,16)>>>0, decoder=new TextDecoder();
  if(!output)throw Error('Viewer controls unavailable');
  dispatch(action.light,Number(blue));
  function input(...args){
    const moving=turning(),result=dispatch(...args);
    if(result===0||result===3)return result;
    if(result===2)dirty=true;
    if(moving!==turning()||result===2)sync();
    request();
    return result;
  }
  const orbit=new Float32Array(9),up=new Float32Array(3);
  uniforms.uOrbit={value:orbit};
  uniforms.uUp={value:up};
  uniforms.uFlow={value:1};
  uniforms.uGravity={value:b.mm_gravity()};
  const fragmentShader=`precision highp float;
    uniform vec2 resolution;
    float uPixel,coverageH;
    uniform float uHero,uFlow,uGravity;
    uniform mat3 uOrbit;
    uniform vec3 uUp;
    vec3 orbitH(vec3 p){return uOrbit*p;}
    vec3 unorbitH(vec3 p){return transpose(uOrbit)*p;}
    uniform float uAngle,uTilt,uTop,uBottom,uFront,uClock,uBlue;
    out vec4 result;
    ${shader}
    void main(){
      uPixel=max(5.31/resolution.y,3.48/resolution.x);
      vec2 uv=(gl_FragCoord.xy-resolution*0.5)*uPixel;
      if(uHero>0.5){
        // Render just the visible part of the portrait. A rolled camera
        // frames the throat and the two chambers across the entire hero.
        uPixel=max(2.85/resolution.y,3.53/resolution.x);
        vec2 p=(gl_FragCoord.xy-resolution*vec2(0.575,0.5))*uPixel;
        uv=mat2(0.981627,0.190809,-0.190809,0.981627)*p;
      }
      vec3 light=picture(uv);
      float alpha=uHero>0.5?coverageH:1.0;
      result=vec4(light*alpha,alpha);
    }`;
  function init(){
    const T=typeof loadMementoThree==='function'?loadMementoThree():MementoThree;
    const context=canvas.getContext('webgl2',{alpha:hero,premultipliedAlpha:true,antialias:false,depth:false,
      powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
    if(!context) throw Error('WebGL unavailable');
    if(context.getParameter(context.MAX_TEXTURE_SIZE)<4096){
      context.getExtension('WEBGL_lose_context')?.loseContext();
      throw Error('Limited graphics device');
    }
    const renderer=new T.WebGLRenderer({canvas,context,alpha:hero,premultipliedAlpha:true});
    gpu={renderer,scene:new T.Scene(),camera:new T.Camera()};
    renderer.debug.onShaderError=()=>{throw Error('Shader unavailable')};
    uniforms.resolution.value=new T.Vector2();
    gpu.material=new T.RawShaderMaterial({uniforms,glslVersion:T.GLSL3,fragmentShader,
      vertexShader:'in vec3 position; void main(){gl_Position=vec4(position,1.0);}',
      depthTest:false,depthWrite:false});
    gpu.geometry=new T.PlaneGeometry(2,2);
    const mesh=new T.Mesh(gpu.geometry,gpu.material);
    mesh.frustumCulled=false;
    gpu.scene.add(mesh);
    canvas.addEventListener('webglcontextlost',lost,{once:true});
  }
  function lost(e){
    if(e.target===canvas) disable(1);
  }
  function disable(reason,explicit=false){
    dispatch(action.enable,0,reason,explicit);
    request();
    target.querySelector('img').hidden=false;
    canvas.hidden=true;
    canvas.classList.remove('painted');
    canvas.removeEventListener('webglcontextlost',lost);
    if(gpu){
      gpu.geometry?.dispose();
      gpu.material?.dispose();
      gpu.renderer.dispose();
      if(!gpu.renderer.getContext().isContextLost()) gpu.renderer.forceContextLoss();
      gpu=null;
    }
    // Never reuse a lost context. The replacement does no work until opted in.
    const fresh=canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas=fresh;
    sync();
  }
  function sync(){
    const tr=window.mementoLocale?.tr??(text=>text);
    const n=b.mm_studio_controls(ptr,count,output,2048);
    if(!n||n>2048)throw Error('Invalid viewer controls');
    const ui=JSON.parse(decoder.decode(new Uint8Array(b.memory.buffer,output,n)));
    for(const el of [play,smallPlay].filter(Boolean)){
      el.textContent=ui.play;
      el.setAttribute('aria-label',tr(ui.description));
      el.hidden=!ui.enabled;
    }
    play.dataset.action=ui.action;
    play.title=tr(ui.description)+' (Space)';
    flip.setAttribute('aria-disabled',String(ui.turning));
    for(const el of [flip,lighting,get('reset')])el.hidden=!ui.enabled;
    for(const el of buttons){
      el.hidden=false;
      el.textContent=ui.mode;
      el.setAttribute('aria-pressed',String(ui.enabled));
      el.title=tr(ui.toggle)+(ui.reason?' · '+tr(ui.reason):'');
    }
    lighting.textContent=ui.lighting;
    lighting.setAttribute('aria-label',tr(ui.switch_light));
    get('hint').textContent=tr(ui.hint)+(ui.notice?' '+tr(ui.notice):'');
  }
  function bindFrame(){
    const data=values();
    for(let i=0;i<9;i++)orbit[i]=data[7+i];
    for(let i=0;i<3;i++)up[i]=data[16+i];
    uniforms.uClock.value=data[19];
    uniforms.uAngle.value=data[20]%(2*Math.PI);
    uniforms.uTilt.value=0.115;
    uniforms.uFront.value=data[3];
    uniforms.uFlow.value=data[4];
    uniforms.uTop.value=data[5];
    uniforms.uBottom.value=data[6];
    uniforms.uBlue.value=data[34];
  }
  function paint(){
    const w=target.clientWidth,h=target.clientHeight;
    if(!w||!h) return false;
    if(!gpu) init();
    const {renderer,scene,camera}=gpu;
    if(dirty){
      const scale=b.mm_studio_scale(ptr,count,w,h,window.devicePixelRatio||1,target===dock,values()[27]>=0);
      renderer.setSize(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),false);
      renderer.getDrawingBufferSize(uniforms.resolution.value);
      dirty=false;
    }
    renderer.render(scene,camera);
    if(b.mm_studio_painted(ptr,count))remember('on')
    canvas.hidden=false;
    canvas.classList.add('painted');
    target.querySelector('img').hidden=true;
    return true;
  }
  function active(){return b.mm_viewer_active(ptr,count,document.hidden)}
  function tick(now){
    frame=0;
    if(!active())return;
    try{
      const moving=turning();
      const result=b.mm_studio_tick(ptr,count,previous===null?-1:now-previous,target===dock,values()[27]>=0);
      if(result<0){disable(2);return}
      if(result===0){frame=requestAnimationFrame(tick);return}
      if(result===2)dirty=true;
      previous=now;
      if(moving!==turning())sync();
      bindFrame();
      if(!paint())return;
    }catch{
      disable(3);
      return;
    }
    if(!paused())frame=requestAnimationFrame(tick);
    else previous=null;
  }
  function request(){
    if(active()&&frame)return;
    cancelAnimationFrame(frame);frame=0;previous=null;
    if(active())frame=requestAnimationFrame(tick);
  }
  function set(on,explicit=false){
    if(!on){disable(0,explicit);if(explicit)remember('off');return}
    input(action.enable,1,0,explicit);
  }
  function remember(value){
    pending=pending.then(()=>store(value)).catch(()=>input(action.unsaved));
  }
  for(const button of buttons)button.onclick=()=>set(!values()[32],true);
  const reset=()=>input(action.reset);
  const toggle=()=>input(action.toggle);
  const invert=()=>input(action.flip);
  play.onclick=toggle;
  if(smallPlay)smallPlay.onclick=toggle;
  flip.onclick=invert;
  get('reset').onclick=reset;
  lighting.onclick=()=>input(action.light,-1);
  stage.addEventListener('keydown',e=>{
    if(e.target!==canvas||e.metaKey||e.ctrlKey||e.altKey)return;
    const code=e.key.length===1?e.key.charCodeAt(0):['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].indexOf(e.key)+1037;
    if(input(action.key,code,e.repeat))e.preventDefault();
  });
  stage.addEventListener('pointerdown',e=>{
    if(e.target===canvas&&e.isPrimary&&e.button===0&&input(action.down,e.pointerId,e.clientX,e.clientY))
      canvas.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove',e=>input(e.shiftKey?action.roll:action.drag,e.pointerId,e.clientX,e.clientY));
  stage.addEventListener('lostpointercapture',e=>input(action.up,e.pointerId));
  media.addEventListener('change',()=>input(action.motion,Number(media.matches)));
  const size=new ResizeObserver(()=>{dirty=true;request()});
  const sight=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.target===target)dispatch(action.visible,Number(entry.isIntersecting));
    request();
  });
  function move(next){
    size.disconnect();sight.disconnect();
    target.querySelector('img').hidden=false;
    target=next;dirty=true;dispatch(action.move);
    canvas.hidden=true;
    if(target===dock){
      canvas.removeAttribute('tabindex');
      canvas.setAttribute('aria-hidden','true');
      dock.prepend(canvas);
    }else{
      canvas.tabIndex=0;
      canvas.removeAttribute('aria-hidden');
      stage.append(canvas);
    }
    size.observe(target);sight.observe(target);request();
  }
  document.addEventListener('visibilitychange',request);
  move(dock||stage);
  Promise.resolve().then(()=>store()).catch(()=> 'off').then(value=>{
    set(!!b.mm_viewer_default(ptr,count,value==='on'?1:value==='off'?-1:0,limited));
  });
  return {
    open(){host.showModal();move(stage)},
    close(){move(dock)},
    suspend(value){dispatch(action.suspend,Number(value));request()},
    theme(value){input(action.light,Number(value))}
  };
}
