import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,accessSync,constants,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {join} from 'node:path';

const run=(cmd,...args)=>execFileSync(cmd,args,{encoding:'utf8'});
const version=readFileSync('core/package.blood','utf8').match(/version: "([0-9.]+)"/)[1];
for(const variant of ['macos','terminal']){
  const dest=mkdtempSync('.build/archive-');
  const zip='downloads/memento-'+variant+'.zip';
  run('unzip','-tq',zip);
  run('ditto','-x','-k',zip,dest);
  const mac=variant==='macos';
  const root=join(dest,mac?'memento.app/Contents':'memento');
  const resources=mac?join(root,'Resources'):root;
  const engine=join(root,mac?'MacOS/memento':'memento');
  for(const file of readdirSync(dest,{recursive:true}))
    assert.doesNotMatch(file,/(^|\/)(hourglass-mode|profile\.json|\.DS_Store|\.git|node_modules|\.build)(\/|$)/);
  for(const file of ['LICENSE','THIRD-PARTY-NOTICES.md','UNICODE-LICENSE.txt' ,'INSTALL.md'])
    assert.deepEqual(readFileSync(join(resources,file)),readFileSync(file));
  if(variant!=='terminal') assert.deepEqual(readFileSync(join(resources,'memento.html')),readFileSync('downloads/memento.html'));
  assert.ok(!readdirSync(resources).includes('browser.mjs'));
  if(mac){
    run('codesign','--verify','--strict','--deep',join(dest,'memento.app'));
    assert.equal(run('plutil','-extract','CFBundleShortVersionString','raw',join(root,'Info.plist')).trim(),version);
  }
  accessSync(engine,constants.X_OK);
  run('codesign','--verify','--strict',engine);
  assert.equal(run('lipo','-archs',engine).trim(),'arm64');
  if(mac){
    assert.deepEqual(readdirSync(join(root,'MacOS')),['memento']);
    assert.deepEqual(readFileSync(engine),readFileSync('downloads/memento.app/Contents/MacOS/memento'));
    assert.match(run('nm',engine),/ T _mm_native_store$/m);
  }else{
    const profile=JSON.parse(execFileSync(engine,['--profile'],{env:{...process.env,MEMENTO_DIR:dest}}));
    assert.equal(profile.age,35);
  }
  console.log('PASS: extracted '+zip);
}
