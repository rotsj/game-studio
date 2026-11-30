import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { HygieneError, runHygiene } from './repository-hygiene.mjs';

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'game-hygiene-'));
  fs.mkdirSync(path.join(root, 'game-portfolio', 'games', '01-demo', 'src'), { recursive: true });
  fs.mkdirSync(path.join(root, '.github', 'workflows'), { recursive: true });
  fs.writeFileSync(
    path.join(root, '.gitignore'),
    [
      'game-portfolio/games/*/evidence/',
      'game-portfolio/games/*/dist/',
      'game-portfolio/games/*/build/',
      'game-portfolio/games/*/coverage/',
      'game-portfolio/games/*/.nyc_output/',
      'game-portfolio/games/*/test-results/',
      'game-portfolio/games/*/playwright-report/',
      'game-portfolio/games/*/blob-report/',
      'game-portfolio/games/*/node_modules/',
      'game-portfolio/games/*/.cache/',
      'game-portfolio/games/*/.vite/',
      'game-portfolio/games/*/.vitest/',
      'game-portfolio/games/*/.wrangler/',
      '*.log',
      '*.tsbuildinfo',
    ].join('\n'),
  );
  fs.writeFileSync(
    path.join(root, 'game-portfolio', 'games.json'),
    JSON.stringify([{ slug: '01-demo' }]),
  );
  fs.writeFileSync(
    path.join(root, 'game-portfolio', 'games', '01-demo', 'src', 'main.ts'),
    'export {};\n',
  );
  fs.mkdirSync(path.join(root, 'game-portfolio', 'games', '01-demo', 'src', 'levels'), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(root, 'game-portfolio', 'games', '01-demo', 'src', 'levels', 'generated.ts'),
    'export const levels = [];\n',
  );
  fs.writeFileSync(path.join(root, 'game-portfolio', 'games', '01-demo', 'package.json'), '{}\n');
  execFileSync('git', ['init', '--quiet'], { cwd: root });
  execFileSync('git', ['add', '.'], { cwd: root });
  return root;
}

function withFixture(run) {
  const root = fixture();
  try {
    return run(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('accepts ignored outputs while allowing game source and assets', () =>
  withFixture((root) => {
    assert.deepEqual(runHygiene({ root }), { games: 1, tracked: 5 });
  }));

for (const output of [
  'evidence/result.json',
  'dist/assets/index.js',
  'build/manifest.json',
  'coverage/lcov.info',
  '.nyc_output/out.json',
  'test-results/failure.png',
  'playwright-report/index.html',
  'blob-report/report.zip',
  'node_modules/vite/index.js',
  '.cache/result.json',
  '.vite/deps/chunk.js',
  '.vitest/cache.json',
  '.wrangler/state/v3.json',
  'runtime.log',
  'tsconfig.tsbuildinfo',
])
  test(`rejects force-added generated output: ${output}`, () =>
    withFixture((root) => {
      const file = path.join(root, 'game-portfolio', 'games', '01-demo', output);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, '{}\n');
      execFileSync('git', ['add', '--force', path.relative(root, file)], { cwd: root });
      assert.throws(
        () => runHygiene({ root }),
        (error) => error instanceof HygieneError && error.message.includes(output),
      );
    }));

test('rejects a nested negation that exposes a representative evidence output', () =>
  withFixture((root) => {
    const ignore = path.join(root, '.gitignore');
    fs.appendFileSync(
      ignore,
      '\n!game-portfolio/games/01-demo/evidence/\ngame-portfolio/games/01-demo/evidence/*\n!game-portfolio/games/01-demo/evidence/fail.json\n',
    );
    assert.throws(
      () => runHygiene({ root }),
      (error) =>
        error instanceof HygieneError &&
        error.message.includes('game-portfolio/games/01-demo/evidence/fail.json must be ignored'),
    );
  }));

test('rejects GitHub artifact upload and download actions', () =>
  withFixture((root) => {
    fs.writeFileSync(
      path.join(root, '.github', 'workflows', 'ci.yml'),
      'steps:\n  - uses: actions/upload-artifact@v4\n  - uses: actions/download-artifact@v4\n',
    );
    assert.throws(
      () => runHygiene({ root }),
      (error) =>
        error instanceof HygieneError &&
        error.message.includes('Workflow artifact action is forbidden'),
    );
  }));
