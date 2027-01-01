const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {inflateSync} = require('node:zlib');
for (const [age, span, minutes] of [[0,1,0],[35,80,0],[35,81,480],[129,130,1440]]) {
  const args = ['--age', String(age), '--life', String(span), '--minutes', String(minutes)];
  const png = execFileSync('./memento', [...args, '--png']);
  const stride = png.readUInt32BE(16) + 1;
  const height = png.readUInt32BE(20);
  const pos = png.indexOf('IDAT');
  const data = inflateSync(png.subarray(pos + 4, pos + 4 + png.readUInt32BE(pos - 4)));
  assert.equal(data.length, stride * height);
  const rows = execFileSync('./memento', [...args, '--csv'], {encoding:'utf8'}).trim().split('\n').slice(1);
  assert.equal(rows.length, span * 52);
  rows.forEach((line,i) => {
    const col = i % 104, row = Math.floor(i/104);
    const x = 9 + 14 * col + Math.floor(12.04 * Math.floor(col/26));
    const y = 9 + 14 * row + Math.floor(12.04 * Math.floor(row/5));
    const active = line.endsWith(',1');
    const expected = i < age*52 ? (active ? 4 : 1) : i === age*52 ? 3 : (active ? 5 : 2);
    const center = y*stride+x+1;
    assert.equal(data[center], i > age*52 ? 0 : expected, 'center of week ' + i);
    assert.equal(data[center+(i===age*52 ? 5 : 4)], expected, 'edge of week ' + i);
  });
}
for (const theme of ['blood-red','passive-blue']) {
  for (const shape of ['circle','square']) {
    const png=execFileSync('./memento',['--age','1','--life','2','--theme',theme,'--shape',shape,'--png']);
    const palette=png.indexOf('PLTE')+4;
    assert.equal(png.subarray(palette+3,palette+6).toString('hex'),theme==='blood-red'?'db747c':'91afd0');
    assert.equal(png.subarray(palette+9,palette+12).toString('hex'),'ff4055');
    const offset=png.indexOf('IDAT');
    const data=inflateSync(png.subarray(offset+4,offset+4+png.readUInt32BE(offset-4)));
    assert.equal(data[13*(png.readUInt32BE(16)+1)+14],shape==='square'?1:0);
  }
}
console.log('PASS: every PNG week matches CSV for 1, 80, 81 and 130 years');
