import {test} from 'node:test';
import assert from 'node:assert/strict';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {delimiter, join, resolve} from 'node:path';
import {cleanupTargets, removeTargets} from '../scripts/prepare-release.mjs';

test('release cleanup removes identified leftovers, not source or current builds', () => {
  const scratch = resolve('.build/scratch');
  mkdirSync(scratch, {recursive: true});
  const root = mkdtempSync(join(scratch, 'release-cleanup-test-'));
  try {
    for (const name of ['.build/archive-Ab1234', '.build/check-Ab1234',
      '.build/memento-blood-cache', '.build/review-clone/.git', '.build/publish.git',
      '.build/blood-worktree/.build/clang', 'downloads/v0.2.0-beta', 'downloads/web', 'scripts/__pycache__',
      'tmp-skills', 'node_modules']) mkdirSync(join(root, name), {recursive: true});
    for (const name of ['.build/archive-Ab1234/fixture', '.build/check-Ab1234/profile.json',
      '.build/review-clone/.git/HEAD', '.build/publish.git/HEAD', '.build/activity.png',
      '.build/review.log', 'downloads/v0.2.0-beta/old.zip', 'downloads/web/index.html',
      'downloads/memento-hero.webp', 'downloads/memento-mark.webp', 'downloads/memento.html',
      'scripts/__pycache__/test.pyc', 'tmp-skills/fixture', 'node_modules/fixture']) {
      writeFileSync(join(root, name), 'fixture');
    }
    const paths = cleanupTargets(root);
    for (const path of ['.build/archive-Ab1234', '.build/check-Ab1234', '.build/activity.png',
      '.build/review.log', '.build/review-clone', '.build/memento-blood-cache', '.build/blood-worktree/.build/clang',
      'downloads/v0.2.0-beta', 'scripts/__pycache__', 'tmp-skills']) assert.ok(paths.includes(path), path);
    assert.throws(() => removeTargets(root, ['.build/publish.git']), /unexpected cleanup target/);
    removeTargets(root, paths);
    for (const path of paths) assert.equal(existsSync(join(root, path)), false, path);
    for (const path of ['.build/publish.git/HEAD', '.build/blood-worktree',
      'downloads/web/index.html', 'downloads/memento-hero.webp', 'downloads/memento-mark.webp',
      'downloads/memento.html', 'node_modules/fixture']) assert.ok(existsSync(join(root, path)), path);
    assert.deepEqual(cleanupTargets(root), []);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('release cleanup refuses symlinked build directories and targets', () => {
  const scratch = resolve('.build/scratch');
  mkdirSync(scratch, {recursive: true});
  const root = mkdtempSync(join(scratch, 'release-cleanup-test-'));
  try {
    symlinkSync(scratch, join(root, '.build'));
    assert.throws(() => cleanupTargets(root), /not a symlink/);
    rmSync(join(root, '.build'));
    mkdirSync(join(root, '.build'));
    symlinkSync(scratch, join(root, '.build/clang'));
    assert.throws(() => removeTargets(root, cleanupTargets(root)), /Refusing to remove symlink/);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('release command reports failed checks but still cleans selected files', () => {
  const scratch = resolve('.build/scratch');
  mkdirSync(scratch, {recursive: true});
  const root = mkdtempSync(join(scratch, 'release-cleanup-test-'));
  try {
    for (const name of ['scripts', 'bin', '.build/clang', '.build/publish.git'])
      mkdirSync(join(root, name), {recursive: true});
    const script = join(root, 'scripts/prepare-release.mjs');
    copyFileSync(resolve('scripts/prepare-release.mjs'), script);
    writeFileSync(join(root, 'bin/git'), '#!/bin/sh\nexit 0\n', {mode: 0o755});
    writeFileSync(join(root, 'memento-git'), '#!/bin/sh\nexit 0\n', {mode: 0o755});
    writeFileSync(join(root, 'bin/npm'), '#!/bin/sh\nif [ "$2" = build ]; then exit 13; fi\nexit 0\n', {mode: 0o755});
    const env = {...process.env, PATH: join(root, 'bin') + delimiter + process.env.PATH};
    const preview = spawnSync(process.execPath, [script, '--preview'], {encoding: 'utf8', env});
    assert.equal(preview.status, 0);
    assert.match(preview.stdout, /Would remove/);
    assert.ok(existsSync(join(root, '.build/clang')));
    const result = spawnSync(process.execPath, [script], {encoding: 'utf8', env});
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Cleanup completed, but release checks failed/);
    assert.equal(existsSync(join(root, '.build/clang')), false);
    assert.ok(existsSync(join(root, '.build/publish.git')));
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('release command clears stale compiler cache and runs all checks', () => {
  const scratch = resolve('.build/scratch');
  mkdirSync(scratch, {recursive: true});
  const root = mkdtempSync(join(scratch, 'release-cleanup-test-'));
  try {
    for (const name of ['scripts', 'bin', '.build/clang'])
      mkdirSync(join(root, name), {recursive: true});
    const script = join(root, 'scripts/prepare-release.mjs');
    copyFileSync(resolve('scripts/prepare-release.mjs'), script);
    for (const name of ['bin/git', 'memento-git'])
      writeFileSync(join(root, name), '#!/bin/sh\nexit 0\n', {mode: 0o755});
    writeFileSync(join(root, 'bin/npm'), '#!/bin/sh\n[ ! -e .build/clang ] || exit 1\nprintf "%s\\n" "$2" >> checks.txt\nexit 0\n', {mode: 0o755});
    const env = {...process.env, PATH: join(root, 'bin') + delimiter + process.env.PATH};
    const result = spawnSync(process.execPath, [script], {encoding: 'utf8', env});
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Running npm run check[\s\S]*Running npm run build[\s\S]*Running npm run test/);
    assert.match(result.stdout, /Cleanup and automated checks completed/);
    assert.equal(existsSync(join(root, '.build/clang')), false);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});
