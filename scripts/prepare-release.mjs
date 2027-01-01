import {lstatSync, readdirSync, realpathSync, rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import {delimiter, dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const temporaryDirectory = /^(?:(?:archive|check|page|sync)-[A-Za-z0-9]{6}|terminal-[a-z0-9_]{8})$/;
const oldBeta = /^v\d+\.\d+\.\d+-beta(?:-[A-Za-z0-9]+)?$/;
const buildImages = ['activity.png', 'angles.png', 'check.png', 'film-06.png',
  'film.png', 'rotation.png', 'still.png', 'streams.png'];
const fixedTargets = [
  '.DS_Store', 'downloads/.DS_Store', 'tmp-skills', 'scripts/__pycache__',
  '.build/memento-blood-cache', '.build/clang', '.build/blood-worktree/.build/clang', '.build/hourglass',
  '.build/review-clone', '.build/review-final',
  ...buildImages.map(name => '.build/' + name),
  'downloads/memento-flip.mp4', 'downloads/memento-hourglass.mp4',
  'downloads/memento-pour.png', 'downloads/week-table.png'
];

function statIfPresent(path) {
  try {
    return lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function safeDirectory(root, name) {
  const path = join(root, name);
  const stat = statIfPresent(path);
  if (!stat) return null;
  if (!stat.isDirectory() || stat.isSymbolicLink() || realpathSync(path) !== path) {
    throw Error(`Refusing to use ${path}: expected a local directory, not a symlink.`);
  }
  return path;
}

export function cleanupTargets(root) {
  root = realpathSync(root);
  const build = safeDirectory(root, '.build');
  const downloads = safeDirectory(root, 'downloads');
  safeDirectory(root, 'scripts');
  if (build && statIfPresent(join(build, 'blood-worktree'))) {
    safeDirectory(root, '.build/blood-worktree');
    safeDirectory(root, '.build/blood-worktree/.build');
  }
  const paths = [...fixedTargets];
  if (build) {
    for (const entry of readdirSync(build, {withFileTypes: true})) {
      if (entry.isDirectory() && temporaryDirectory.test(entry.name)) paths.push('.build/' + entry.name);
      if (entry.isFile() && entry.name.endsWith('.log')) paths.push('.build/' + entry.name);
    }
  }
  if (downloads) {
    for (const entry of readdirSync(downloads, {withFileTypes: true})) {
      if (entry.isDirectory() && oldBeta.test(entry.name)) paths.push('downloads/' + entry.name);
    }
  }
  return paths.filter(path => statIfPresent(join(root, path))).sort();
}

export function removeTargets(root, paths) {
  root = realpathSync(root);
  const allowed = new Set(cleanupTargets(root));
  for (const name of paths) {
    if (!allowed.has(name)) throw Error(`Refusing unexpected cleanup target: ${name}`);
    const path = join(root, name);
    const stat = statIfPresent(path);
    if (!stat) continue;
    if (stat.isSymbolicLink()) throw Error(`Refusing to remove symlink: ${path}`);
    console.log('Removing ' + relative(root, path));
    rmSync(path, {recursive: stat.isDirectory()});
  }
}

function run(root, command, args) {
  const env = {...process.env, PATH: [process.env.PATH, join(homedir(), '.blood/bin')].filter(Boolean).join(delimiter)};
  const result = spawnSync(command, args, {cwd: root, stdio: 'inherit', env});
  if (result.error) {
    console.error(`Could not run ${command}: ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    console.error(`${command} ${args.join(' ')} failed${result.signal ? ` (${result.signal})` : ` (exit ${result.status})`}.`);
    return false;
  }
  return true;
}

function checkTrackedIgnored(root, command) {
  const result = spawnSync(command, ['ls-files', '-ci', '--exclude-standard', '-z'],
    {cwd: root, encoding: 'utf8'});
  if (result.error || result.status !== 0) {
    throw Error(`Could not check tracked ignored files with ${command}: ${result.error?.message || result.stderr}`);
  }
  const paths = result.stdout.split('\0').filter(Boolean);
  if (paths.length) throw Error(`Ignored files are still tracked by ${command}:\n${paths.join('\n')}`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--preview')) {
    throw Error('Usage: npm run prepare-release [-- --preview]');
  }
  const root = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
  const paths = cleanupTargets(root);
  console.log(`${args[0] === '--preview' ? 'Would remove' : 'Cleanup targets'}: ${paths.length}`);
  for (const path of paths) console.log('  ' + path);
  if (args[0] === '--preview') return;

  const localFiles = ['.opencode/ENV.md', 'scripts/__pycache__/gen_i18n.cpython-314.pyc'];
  const gitArgs = ['rm', '--cached', '--ignore-unmatch', '--', ...localFiles];
  if (!run(root, 'git', gitArgs) || !run(root, join(root, 'memento-git'), gitArgs)) {
    throw Error('Could not untrack machine-local files; no cleanup was performed.');
  }
  checkTrackedIgnored(root, 'git');
  checkTrackedIgnored(root, join(root, 'memento-git'));

  const staleCaches = new Set(['.build/clang', '.build/blood-worktree/.build/clang']);
  removeTargets(root, cleanupTargets(root).filter(path => staleCaches.has(path)));
  let checksPassed = true;
  for (const script of ['check', 'build', 'test']) {
    console.log(`\nRunning npm run ${script}...`);
    if (!run(root, 'npm', ['run', script])) {
      checksPassed = false;
      break;
    }
  }

  console.log('\nCleaning release leftovers...');
  removeTargets(root, cleanupTargets(root));
  if (!checksPassed) throw Error('Cleanup completed, but release checks failed. Fix the reported error before releasing.');
  console.log('\nCleanup and automated checks completed. Review and commit the source before running npm run release.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
