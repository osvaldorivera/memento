// Verify all locale files expose the same keys.
const fs = require('node:fs');
const vm = require('node:vm');
const files = {
  en: 'i18n.js',
  es: 'i18n/es.js',
  fr: 'i18n/fr.js',
  ja: 'i18n/ja.js',
  pt: 'i18n/pt.js'
};
const sandbox = {window: {}, console};
vm.createContext(sandbox);
for (const [lang, file] of Object.entries(files)) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox);
}
const en = sandbox.window.MESTO_I18N.en;
const langs = {en: en};
for (const lang of Object.keys(files).filter(l => l !== 'en')) langs[lang] = sandbox.window.MESTO_I18N[lang];

const enKeys = Object.keys(en).sort();
for (const lang of Object.keys(langs)) {
  const keys = Object.keys(langs[lang]).sort();
  const missing = enKeys.filter(k => !(k in langs[lang]));
  const extra = keys.filter(k => !(k in en));
  if (missing.length || extra.length) throw new Error(`${lang}: missing=${missing} extra=${extra}`);
}
console.log('PASS: all locales share ' + enKeys.length + ' keys');
