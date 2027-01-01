import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const version=readFileSync('core/package.blood','utf8').match(/version: "(\d+\.\d+\.\d+)"/)[1];
const tag='v'+version;
const archives=['terminal','macos'].map(name=>'memento-'+name+'.zip');
mkdirSync('.build/scratch',{recursive:true});
const env={...process.env,TMPDIR:resolve('.build/scratch'),MEMENTO_DIR:mkdtempSync(resolve('.build/release-data-'))};
const run=(cmd,...args)=>execFileSync(cmd,args,{env,stdio:'inherit'});
const git=(...args)=>execFileSync('./memento-git',args,{env,encoding:'utf8'}).trim();
const profile=env.MEMENTO_NOTARY_PROFILE;
if (!!profile!==!!env.MEMENTO_SIGN_ID) throw Error('Set both signing identity and notary profile, or neither for local beta');
if (git('status','--porcelain')) throw Error('Commit the source before generating release archives');
const commit=git('rev-parse','HEAD');
run(process.execPath,'build.mjs','check');
run(process.execPath,'build.mjs');
run(process.execPath,'tests/verify.mjs');
const stage=mkdtempSync(resolve('.build/release-'));
for(const name of archives) copyFileSync('downloads/'+name,stage+'/'+name);
if(profile){
  // Refuse ad-hoc, development and mixed-team binaries before submission.
  let team;
  for(const path of ['memento','downloads/memento.app','downloads/memento.app/Contents/MacOS/memento']){
    run('codesign','--verify','--strict',path);
    const info=spawnSync('codesign',['-dv','--verbose=4',path],{env,encoding:'utf8'});
    assert.equal(info.status,0);
    assert.match(info.stderr,/^Authority=Developer ID Application: /m);
    assert.match(info.stderr,/flags=.*\bruntime\b/);
    const id=info.stderr.match(/^TeamIdentifier=([A-Z0-9]{10})$/m)?.[1];
    assert.ok(id,'Missing signing team');
    team??=id;
    assert.equal(id,team,'Signing team mismatch');
  }
  for(const name of archives) {
    const result=JSON.parse(execFileSync('xcrun',['notarytool','submit',stage+'/'+name,
      '--keychain-profile',profile,'--wait','--output-format','json'],{env,encoding:'utf8'}));
    console.log(name,result.id,result.status);
    assert.equal(result.status,'Accepted','Review the Apple notary log for '+result.id);
  }
  const app='downloads/memento.app';
  run('xcrun','stapler','staple',app);
  run('xcrun','stapler','validate',app);
  run('spctl','--assess','--type','execute','--verbose',app);
  run('ditto','-c','-k','--keepParent',app,stage+'/memento-macos.zip');
  copyFileSync(stage+'/memento-macos.zip','downloads/memento-macos.zip');
  run(process.execPath,'tests/archives.mjs');
}
// Standalone static web distribution. No native code or profile data.
const web='memento-web.zip';
run('ditto','-c','-k','--norsrc','--keepParent','downloads/web',stage+'/'+web);
run('unzip','-tq',stage+'/'+web);
const source='memento-source.zip';
git('archive','--format=zip','--prefix=memento-'+version+'/','--output='+stage+'/'+source,commit);
run('unzip','-tq',stage+'/'+source);
const sums=[...archives,web,source].map(name=>createHash('sha256').update(readFileSync(stage+'/'+name)).digest('hex')+'  '+name+'\n');
writeFileSync(stage+'/sha256sums.txt',sums.join(''));
const status=profile?'Developer ID signed and notarized. The desktop app includes a stapled ticket.':
  'Ad-hoc signed early beta, not Developer ID signed or notarized. Gatekeeper may block launch. Build from source or wait for a notarized release if blocked.';
writeFileSync(stage+'/release.md',[
  '# memento '+tag+' · early beta',status,
  'Apple Silicon. The desktop app requires macOS 15 or later. The hosted web app requires HTTPS and WebAssembly.',
  'The new web app works without an account. Install from Safari using Add to Dock or host the web ZIP over HTTPS. Web profiles are stored separately. Transfer them with a passphrase-encrypted backup.',
  'One life table across terminal and desktop. Includes named profiles, milestone ranges, two themes, activity comparisons and PNG/CSV exports.',
  'The hosted web app and Mac settings window include a bronze hourglass. Toggle 3D off at any time. Reduced motion starts still and the terminal needs no graphics hardware.',
  'Each year represents 52 weeks. Estimates cannot predict a lifespan.',
  'See [installation](https://github.com/osvaldorivera/memento/blob/'+tag+'/INSTALL.md) and [known limitations](https://github.com/osvaldorivera/memento/blob/'+tag+'/ISSUES.md).',
  'Source commit '+commit
].join('\n\n')+'\n');
assert.equal(git('rev-parse','HEAD'),commit);
assert.equal(git('status','--porcelain'),'');
const dir='downloads/'+tag+(profile?'-notarized':'-beta');
const dest=mkdtempSync(dir+'-');
for(const file of [...archives,web,source,'sha256sums.txt','release.md']) renameSync(stage+'/'+file,dest+'/'+file);
execFileSync('shasum',['-a','256','-c','sha256sums.txt'],{cwd:dest,env,stdio:'inherit'});
console.log('Ready for review in '+dest);
