import fs from 'node:fs';
globalThis.window = {};
const code = fs.readFileSync('i18n.js','utf8');
eval(code);
const en = window.MESTO_I18N.en;
console.log(JSON.stringify(en));
