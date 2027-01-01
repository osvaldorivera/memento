// Run the shipped Blood model, markup and input handlers. Stub only the
// browser scheduler, layout and GPU. This does not validate shader pixels.
const {JSDOM}=require('jsdom');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const html=readFileSync('downloads/memento-hourglass.html','utf8');
const {window:w}=new JSDOM(html,{url:'https://memento.test/',runScripts:'outside-only',pretendToBeVisual:true});
const get=id=>w.document.getElementById('hg-'+id);
const code=w.document.querySelector('script').textContent;
assert.ok(html.includes('sha256-'+createHash('sha256').update(code).digest('base64')));
const key='memento.hourglass.3d';
w.localStorage.setItem(key,'off');
let frame=null,sight,attempts=0,available=false,draws=0,released=0,values;
Object.assign(w,{
  TextDecoder,
  matchMedia:()=>({matches:false,addEventListener(){}}),
  IntersectionObserver:class{constructor(cb){sight=isIntersecting=>cb([{target:get('stage'),isIntersecting}])}observe(){}disconnect(){}},
  ResizeObserver:class{observe(){}disconnect(){}},
  requestAnimationFrame(cb){frame=cb;return 1},
  cancelAnimationFrame(){frame=null}
});
Object.defineProperties(get('stage'),{clientWidth:{value:400},clientHeight:{value:600}});
w.HTMLCanvasElement.prototype.getContext=function(type,options){
  attempts++;
  assert.equal(type,'webgl2');
  assert.ok(options.failIfMajorPerformanceCaveat);
  return available?{getParameter:()=>8192,isContextLost:()=>false}:null;
};
const paint=t=>{const cb=frame;frame=null;assert.ok(cb);cb(t)};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  w.eval(code+'\nwindow.model=engine;window.lazy=()=>threeLibrary;window.library=loadMementoThree;');
  const b=w.model;
  const ptr=b.blood_alloc(21*8,16)>>>0;
  const sand=new Float64Array(b.memory.buffer,ptr,21);
  sand.fill(0);
  sand[0]=sand[1]=sand[7]=sand[11]=sand[15]=1;
  const total=b.mm_charge();
  const advance=mode=>b.mm_sand_frame(ptr,21,total,0,10,mode);
  advance(0);
  assert.equal(sand[0],1);
  assert.equal(sand[19],0);
  advance(2);
  assert.equal(sand[19],0.1);
  assert.ok(sand[0]<1);
  assert.equal(sand[6],b.mm_level(total-sand[0],-1));
  b.mm_rotate(ptr,21,0,3,Math.PI/2);
  const held=sand[0];
  advance(2);
  assert.equal(sand[0],held);
  b.mm_rotate(ptr,21,0,3,Math.PI/2);
  advance(2);
  assert.ok(Math.abs(sand[0]-1)<1e-10);
  assert.equal(sand[5],b.mm_level(sand[0],-1));
  sand[0]=total;
  for(let i=0;i<10;i++)assert.equal(advance(1),0);
  for(let i=0;i<8;i++)assert.equal(advance(2),0);
  assert.equal(advance(2),1);
  b.blood_free(ptr,21*8);
  let top=2,bottom=-2;
  for(let i=0;i<=540;i++){
    const t=i/10;
    assert.ok(b.mm_sand(t,0)<=top && b.mm_sand(t,1)>=bottom);
    top=b.mm_sand(t,0);bottom=b.mm_sand(t,1);
  }
  assert.equal(top,0);
  assert.equal(b.mm_sand(0,1),b.mm_sand(0.3,1));
  assert.ok(b.mm_turn(60)>b.mm_turn(54));
  assert.equal(b.mm_pour(53.5),1);
  await settle();
  sight(true);
  assert.equal(frame,null);
  assert.equal(w.lazy(),undefined);
  assert.equal(attempts,0);
  get('mode').click();
  paint(10);
  assert.equal(attempts,1);
  assert.equal(get('glass').hidden,true);
  assert.equal(get('mode').hidden,false);
  assert.equal(frame,null);
  // Exercise the real Three scene/material with a recording renderer.
  const three=w.library();
  class Recorder{
    constructor({context}){this.context=context;this.debug={}}
    getContext(){return this.context}
    setSize(x,y){this.x=x;this.y=y}
    getDrawingBufferSize(v){return v.set(this.x,this.y)}
    render(scene){draws++;values=scene.children[0].material.uniforms}
    dispose(){released++}
    forceContextLoss(){}
  }
  w.loadMementoThree=()=>({...three,WebGLRenderer:Recorder});
  available=true;
  get('mode').click();
  paint(100);paint(130);
  assert.equal(draws,2);
  await settle();
  assert.equal(w.localStorage.getItem(key),'on');
  assert.ok(values.uClock.value>0);
  get('glass').dispatchEvent(new w.KeyboardEvent('keydown',{key:' ',bubbles:true}));
  paint(160);
  assert.equal(frame,null);
  const t=values.uClock.value,angle=Array.from(values.uOrbit.value);
  get('glass').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
  get('light').click();
  paint(200);
  assert.notDeepEqual(Array.from(values.uOrbit.value),angle);
  assert.equal(values.uBlue.value,1);
  assert.equal(values.uClock.value,t);
  // A deliberate flip while paused snaps orientation but never advances
  // the clock. Gravity swaps the receiving chamber without resetting sand.
  const keydown=key=>get('glass').dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true}));
  const originalAxis=values.uUp.value[1];
  const originalTop=values.uTop.value;
  get('flip').click();
  paint(217);
  assert.ok(Math.abs(values.uUp.value[1]+originalAxis)<0.0001);
  assert.ok(values.uTop.value<0);
  assert.equal(values.uClock.value,t);
  keydown('f');paint(233);
  assert.ok(Math.abs(values.uTop.value-originalTop)<0.0001);
  for(let i=0;i<12;i++)keydown('ArrowUp');
  paint(249);
  assert.ok(Math.abs(values.uUp.value[1])<0.04);
  assert.equal(values.uFlow.value,0);
  for(let i=0;i<12;i++)keydown('ArrowUp');
  paint(266);
  assert.ok(values.uUp.value[1]<-0.98);
  for(let i=0;i<24;i++)keydown('ArrowUp');
  paint(283);
  assert.ok(values.uUp.value[1]>0.98);
  get('play').click();
  sight(false);
  assert.equal(frame,null);
  sight(true);
  paint(18000);
  assert.equal(values.uClock.value,t);
  get('flip').click();
  for(let i=1;i<=52;i++)paint(18000+i*17);
  assert.ok(values.uUp.value[1]<-0.98);
  const level=values.uTop.value;
  for(let i=53;i<70;i++)paint(18000+i*17);
  assert.ok(values.uTop.value>level);
  get('reset').click();
  let flips=0,sign=1;
  for(let i=0;i<4000;i++){
    paint(19200+i*40);
    const axis=values.uUp.value[1];
    if(sign*axis<-.94){sign=-sign;flips++}
    assert.ok(Number.isFinite(values.uBottom.value));
  }
  assert.ok(flips>=2,'automatic inversion must keep the pour running');
  assert.equal(get('play').textContent,'Pause');
  assert.ok(frame);
  get('glass').dispatchEvent(new w.Event('webglcontextlost'));
  assert.equal(frame,null);
  assert.equal(get('stage').querySelector('img').hidden,false);
  assert.equal(released,1);
  get('mode').click();
  paint(19000);
  get('mode').click();
  await settle();
  assert.equal(released,2);
  assert.equal(frame,null);
  assert.equal(w.localStorage.getItem(key),'off');
  console.log('PASS: continuous Blood rotation and automatic inversions, 360° tilt, gravity reversal, saved off, fallback, pause, turn, light, visibility, context loss and retry');
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>w.close());
