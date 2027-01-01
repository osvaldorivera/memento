import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {extname} from 'node:path';

export function coverage(target=0){
  const counts={blood:0,js:0,swift:0,css:0,html:0,glsl:0};
  const files=['index.html','style.css','page.js','native.js','i18n/runtime.js'];
  const excluded=new Set(['core/package.blood','web/cloud.js','hourglass/three.min.js']);
  for(const dir of ['core','web','macos','hourglass']){
    for(const name of readdirSync(dir,{recursive:true})){
      const file=dir+'/'+name;
      if(!excluded.has(file)&&!name.endsWith('_tests.blood')&&Object.hasOwn(counts,extname(name).slice(1)))files.push(file);
    }
  }
  for(const file of files){
    counts[extname(file).slice(1)]+=readFileSync(file,'utf8').split('\n').filter(line=>line.trim()).length;
  }
  const total=Object.values(counts).reduce((a,b)=>a+b);
  const host=counts.js+counts.swift;
  console.log('Production nonblank lines',counts,'total',total,'Blood', (100*counts.blood/total).toFixed(2)+'%','host',host);
  if(target!==0){
    if(![50,60,70].includes(target))throw Error('Supported gates are 50, 60 and 70');
    const checkpoint='.build/phase-'+(target-10)+'.json';
    const prior=existsSync(checkpoint)?JSON.parse(readFileSync(checkpoint,'utf8')).host:undefined;
    const ceiling=target===50?2201:target===60?Math.min(2115,prior??2115):prior;
    if(!Number.isInteger(ceiling))throw Error('Run the preceding phase first');
    if(host>=ceiling||counts.blood*100<target*total)
      throw Error('Migration gate unmet: '+target+'% and fewer than '+ceiling+' host lines required');
  }
  return {counts,total,host};
}
