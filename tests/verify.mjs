import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';

mkdirSync('.build/scratch',{recursive:true});
const env = {...process.env, MEMENTO_LANG:"en", TMPDIR:resolve('.build/scratch'),
  MEMENTO_DIR:mkdtempSync(resolve('.build/check-')), CLANG_MODULE_CACHE_PATH:resolve('.build/clang')};
const run = (cmd,...args) => execFileSync(cmd,args,{stdio:'inherit',env});
run(process.execPath,'--test','tests/prepare-release.mjs');
for (const test of ['desktop.cjs','locales.cjs','sync.mjs','raster.cjs','page.cjs','hourglass.cjs','web.cjs','archives.mjs'])
  run(process.execPath,'tests/'+test);
run('python3','-B','tests/terminal.py');
run('swift','-module-cache-path',env.CLANG_MODULE_CACHE_PATH,'tests/desktop-level.swift');

const native=resolve('.build/blood-worktree/.build');
run('swiftc','-module-cache-path',env.CLANG_MODULE_CACHE_PATH,'-import-objc-header',native+'/memento.h',
  'tests/desktop-frame.swift',native+'/libmemento.a','-o',resolve('.build/desktop-frame'));
run(resolve('.build/desktop-frame'));
