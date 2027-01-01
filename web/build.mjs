import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export function buildWeb(studio,read){
  const out='downloads/web/';
  rmSync(out,{recursive:true,force:true});
  mkdirSync(out,{recursive:true});
  const html=read('index.html')
    .replace(/  <script src=.*\n/g,'')
    .replace(/  <meta http-equiv="Content-Security-Policy".*\n/,`  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self'; style-src 'self'; worker-src 'self'; manifest-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <meta name="referrer" content="no-referrer">
  <meta name="description" content="Keep a private life-in-weeks table in your browser. Save to the Dock and use it offline.">
  <meta property="og:title" content="memento · Your life in weeks">
  <meta property="og:description" content="Keep a private life-in-weeks table in your browser. Save to the Dock and use it offline.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://memento.observer/app/">
  <meta property="og:image" content="https://memento.observer/assets/social-preview.png">
  <meta property="og:image:alt" content="Your life in weeks, with a fictional life-in-weeks grid.">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="https://memento.observer/assets/social-preview.png">
  <link rel="canonical" href="https://memento.observer/app/">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="apple-touch-icon" href="icon-180.png">
  <link rel="icon" href="icon-192.png">
  <script defer src="app.js"></script>
`)
    .replace('  <link rel="stylesheet" href="hourglass/viewer.css">','')
    .replace('<body>', '<body spellcheck="false"><noscript>Enable JavaScript to open the life table.</noscript>')
    .replace('  <main class="wrap">',()=>`  <button hidden class="wrap outlined" id="webRecovery">Reset unreadable web data</button>
  <main hidden class="wrap">
${read('web/controls.html')}`)
    .replace('hourglass/mark.webp','mark.webp')
    .replace('Changes also appear in the terminal and desktop overlay on this Mac.','Changes apply to this web profile. Review age and estimate changes before saving.')
    .replace('This choice is shared by your local terminal and desktop overlay.','Choose a color for this profile.')
    .replace('across all local views','in this web app');
  assert.ok(html.includes('id="webBar"')&&html.includes("connect-src 'none'"));
  writeFileSync(out+'index.html',html);
  const code=[studio,read('web/bridge.js'),read('web/vault.js'),read('web/app.js'),read('page.js')].join('\n;\n');
  assert.ok(!code.includes("fetch('/profile'")&&!code.includes('messageHandlers'));
  writeFileSync(out+'app.js',code);
  writeFileSync(out+'style.css',['style.css','web/app.css'].map(read).join('\n'));
  for(const path of ['web/manifest.webmanifest','hourglass/mark.webp',
    'THIRD-PARTY-NOTICES.md','UNICODE-LICENSE.txt','LICENSE'])copyFileSync(path,out+path.split('/').pop());
  execFileSync(process.execPath,['macos/icon.mjs','--web',out]);
  const names=readdirSync(out).sort().filter(name=>/\.(html|css|js|png|jpg|webp|webmanifest)$/.test(name));
  const hash=createHash('sha256').update(read('web/sw.js'));
  for(const name of names)hash.update(name).update(readFileSync(out+name));
  const paths=names.map(name=>name==='index.html'?'./':name);
  writeFileSync(out+'sw.js',read('web/sw.js').replace('__BUILD__',hash.digest('hex').slice(0,20))
    .replace('__ASSETS__',JSON.stringify(paths)));
}
