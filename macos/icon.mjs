// macOS icon. A ring of 52 marks around an hourglass, rasterized at each size.
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

function word(n) {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(n);
  return bytes;
}
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name),data]);
  return Buffer.concat([word(data.length),body,word(crc32(body))]);
}
function entry(name,data) {
  return Buffer.concat([Buffer.from(name),word(data.length+8),data]);
}
function draw(size,opaque=false) {
  const stride = size*4+1;
  const rgba = Buffer.alloc(stride*size);
  const aa = 1/size;
  const edge = d => Math.max(0,Math.min(1,.5-d/aa));
  const stroke = Math.max(.023,.83/size);
  for (let row=0; row<size; row++) for(let col=0; col<size; col++) {
    const x=(col+.5)/size-.5, y=(row+.5)/size-.5;
    const u=Math.abs(x), v=Math.abs(y);
    const p=row*stride+1+col*4;
    const box=Math.hypot(Math.max(u-.232,0),Math.max(v-.232,0))-.184;
    if(box>aa&&!opaque) continue;
    const radius=Math.hypot(x,y);
    const a=(Math.atan2(x,-y)+2*Math.PI)%(2*Math.PI);
    const step=2*Math.PI/52;
    const tick=Math.round(a/step);
    const arc=(a-tick*step)*.333;
    const dots=size<48 ? edge(Math.abs(radius-.333)-.009) :
      edge(Math.hypot(arc,radius-.333)-(tick%13===0?.015:.009));
    const cap=edge(Math.hypot(Math.max(0,u-.144),v-.214)-stroke*.76);
    const waist=.005+.136*Math.sin(Math.min(v/.2,1)*Math.PI/2);
    const wall=edge(Math.max(Math.abs(u-waist)-stroke*.60,v-.202));
    const sand=edge(Math.max(u-.096,v-.168,.111-v+.58*u));
    const line=Math.max(cap,wall,sand);
    const metal = [.96,.73,.42].map(z=>Math.min(255,255*z+36*Math.cos(x*19+y*2)));
    const light=17*(.46-y)+26*edge(Math.abs(box)-.004);
    for(let k=0;k<3;k++){
      const base=[14,16,21][k]+light;
      const ring=base+(metal[k]*(tick<23?1:.50)-base)*dots;
      rgba[p+k]=Math.round(ring+(metal[k]-ring)*line);
    }
    rgba[p+3]=opaque?255:Math.round(edge(box)*255);
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([word(size),word(size),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(rgba)),chunk('IEND',Buffer.alloc(0))]);
}
if(process.argv[2]==='--web'){
  for(const size of [180,192,512])writeFileSync(process.argv[3]+'/icon-'+size+'.png',draw(size,true));
  process.exit(0);
}
const sizes = {icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024};
const parts = Object.entries(sizes).map(([tag,size])=>entry(tag,draw(size)));
writeFileSync(process.argv[2],entry('icns',Buffer.concat(parts)));
