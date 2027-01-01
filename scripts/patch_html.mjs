import fs from 'node:fs';
globalThis.window = {};
eval(fs.readFileSync('i18n.js','utf8'));
const en = window.MESTO_I18N.en;
for (const file of ['index.html','web/controls.html']) {
  let html = fs.readFileSync(file,'utf8');
  const used = new Set();
  for (const [k,v] of Object.entries(en)) {
    if (v.includes('{')) continue;
    if (used.has(v)) continue;
    const pat = new RegExp('>' + v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '<');
    if (pat.test(html)) {
      used.add(v);
      html = html.replace(pat, ' data-i18n="' + k + '">' + v + '<');
    }
  }
  fs.writeFileSync(file, html);
}
console.log('patched');
