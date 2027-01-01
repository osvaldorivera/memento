// Offline rendering from the same Blood trajectory and glass shader.
// Run after node build.mjs. Add --film for the silent twelve-second turn.
import {execFileSync,spawn} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {once} from 'node:events';
const root=resolve('.build/hourglass');
mkdirSync(root,{recursive:true});
const env={...process.env,TMPDIR:root};
const b=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(
  readFileSync('blood.js','utf8').match(/bloodBytes = "([^"]+)"/)[1],'base64'))).exports;
b.__wasm_call_ctors?.();
const shader=readFileSync('hourglass/scene.glsl','utf8');
writeFileSync(root+'/scene.inc',shader.replace(/\b\d+\.\d+\b/g,'$&f'));
execFileSync('clang++',['-I'+root,'-std=c++17','-O3','-ffast-math','hourglass/poster.cpp','-o',root+'/render'],{env});
async function render(name,w,h,samples,frames,options){
  const poses=[],total=b.mm_charge();
  let upper=1,flightTime=1;
  for(let i=0;i<frames;i++){
    const t=i/30;
    if(process.argv.includes('--flip')){
      const bank=b.mm_flip(t-1.3)+b.mm_flip(t-5.8),axis=Math.cos(bank);
      const source=axis>=0?upper:total-upper;
      const level=b.mm_level(source,Math.abs(axis));
      const rate=Math.abs(b.mm_discharge(axis,level,source,0.01)*5300);
      upper-=b.mm_discharge(axis,level,source,i?1/30:0);
      flightTime=rate===0?0:flightTime+1/30;
      poses.push([t,b.mm_turn(t),0.115,0,b.mm_front(flightTime),b.mm_level(upper,axis),b.mm_level(total-upper,-axis),bank,rate].join(' '));
    }else{
      poses.push([t,b.mm_turn(t),0.115,0,b.mm_front(1),b.mm_sand(t,0),b.mm_sand(t,1),0,1].join(' '));
    }
  }
  writeFileSync(root+'/poses',poses.join('\n'));
  const child=spawn(root+'/render',[w,h,samples,root+'/poses'],{env,stdio:['ignore','pipe','inherit']});
  const encode=spawn('ffmpeg',['-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',w+'x'+h,'-framerate','30','-i','-',...options,name],{env,stdio:['pipe','inherit','inherit']});
  child.stdout.pipe(encode.stdin);
  const results=await Promise.all([once(child,'close'),once(encode,'close')]);
  if(results.some(([code])=>code!==0)) throw Error('Render failed');
  console.log(name);
}
if(process.argv.includes('--flip')){
  await render('downloads/memento-flip.mp4',640,640,1,270,
    ['-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart']);
  process.exit(0);
}
if(process.argv.includes('--mark')){
  // One seamless turn of the same geometry. The header never needs a
  // second GL context, and the first frame doubles as the still icon.
  const {createCanvas,ImageData}=await import('@napi-rs/canvas');
  const w=60,h=80,frames=64;
  const poses=Array.from({length:frames},(_,i)=>
    [i/8,b.mm_turn(i*48/frames),0.115,0,b.mm_front(1),1.27,-1.18,0,1].join(' '));
  writeFileSync(root+'/mark.pose',poses.join('\n'));
  const raw=execFileSync(root+'/render',[w,h,3,root+'/mark.pose','mark'],{env,maxBuffer:w*h*4*frames+1024});
  const canvas=createCanvas(w*frames,h);
  for(let i=0;i<frames;i++){
    const data=raw.subarray(i*w*h*4,(i+1)*w*h*4);
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),w,h),i*w,0);
  }
  writeFileSync('downloads/memento-mark.webp',canvas.toBuffer('image/webp',94));
  console.log('downloads/memento-mark.webp');
  process.exit(0);
}
if(process.argv.includes('--hero')){
  // Preserve the ray coverage at the silhouette instead of keying out a
  // background color. Use straight RGBA for the still, premultiplied for GL.
  const {createCanvas,ImageData}=await import('@napi-rs/canvas');
  const w=1440,h=1920;
  writeFileSync(root+'/hero.pose',[0,b.mm_turn(0),0.115,0,b.mm_front(1),b.mm_level(1,0.981627),b.mm_level(b.mm_charge()-1,-0.981627),0,1].join(' '));
  const raw=execFileSync(root+'/render',[w,h,2,root+'/hero.pose','rgba'],{env,maxBuffer:w*h*4+1024});
  const canvas=createCanvas(w,h);
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(raw),w,h),0,0);
  writeFileSync('downloads/memento-hero.webp',canvas.toBuffer('image/webp',92));
  console.log('downloads/memento-hero.webp');
  process.exit(0);
}
await render('hourglass/poster.jpg',900,1200,3,1,['-q:v','2']);
execFileSync('ffmpeg',['-v','error','-y','-i','hourglass/poster.jpg','-vf','scale=420:560','-q:v','3','hourglass/thumbnail.jpg'],{env});
if(process.argv.includes('--film')) await render('downloads/memento-hourglass.mp4',768,1024,2,360,
  ['-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','18','-movflags','+faststart']);
