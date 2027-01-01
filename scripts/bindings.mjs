// Mirror the typed Blood window messages at the Swift decoding boundary.
// Reject unknown field types at build time rather than losing them at runtime.
import {readFileSync,writeFileSync} from 'node:fs';
const models=['AppShortcut','AppMenu','AppAlert','AppWindow','AppReply'];
const types={str:'String',bool:'Bool',f64:'Double',i64:'Int',i32:'Int'};
function swiftType(type){
  if(type.startsWith('Vec<')&&type.endsWith('>'))return '['+swiftType(type.slice(4,-1))+']';
  if(models.includes(type))return type;
  if(Object.hasOwn(types,type))return types[type];
  throw Error('Unsupported Blood wire type '+type);
}
const source=readFileSync('core/host.blood','utf8');
const bindings=models.map(name=>{
  const block=source.split('priv struct '+name+' {\n')[1]?.split('\n}')[0];
  if(!block)throw Error('Missing Blood model '+name);
  const fields=block.split('\n').map(line=>{
    const field=line.match(/^\s*priv (\w+): ([\w<>]+)(?: = .+)?$/);
    if(!field)throw Error('Malformed Blood field '+line);
    return '    let '+field[1]+': '+swiftType(field[2]);
  });
  return ['struct '+name+': Decodable {',...fields,'}'].join('\n');
});
writeFileSync('.build/Bindings.swift',bindings.join('\n')+'\n');
