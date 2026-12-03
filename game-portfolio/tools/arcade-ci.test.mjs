import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const workflow = fs.readFileSync(path.join(root, '.github/workflows/arcade.yml'), 'utf8');
const jobs = Object.fromEntries(
  [...workflow.matchAll(/^  ([a-z]+):\n([\s\S]*?)(?=^  [a-z]+:\n|(?![\s\S]))/gm)].map(
    ([, name, body]) => [name, body],
  ),
);

test('arcade push and PR triggers include all game, shared and workflow changes', () => {
  for (const event of ['push', 'pull_request']) {
    const body = workflow.match(
      new RegExp(`^  ${event}:\\n([\\s\\S]*?)(?=^\\S|^  \\w+:)`, 'm'),
    )?.[1];
    assert.ok(body, `${event} is automatic`);
    assert.match(body, /branches: \[main\]/);
    for (const pattern of [
      'game-portfolio/games/**',
      'game-portfolio/games.json',
      'game-portfolio/arcade/**',
      'game-portfolio/tools/**',
      'game-portfolio/package*.json',
      '.github/workflows/**',
      '.gitignore',
    ])
      assert.ok(body.includes(`"${pattern}"`), `${event} covers ${pattern}`);
  }
});

test('matrix reads every registry entry, including future games, without a changed-path filter', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-matrix-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.mkdirSync(path.join(directory, 'game-portfolio'));
  const games = JSON.parse(fs.readFileSync(path.join(root, 'game-portfolio/games.json'), 'utf8'));
  games.push({ slug: '29-future-game' });
  fs.writeFileSync(path.join(directory, 'game-portfolio/games.json'), JSON.stringify(games));
  const output = path.join(directory, 'output');
  const script = jobs.registry.match(/node --input-type=module <<'NODE'\n([\s\S]*?)\n\s+NODE/)?.[1];
  assert.ok(script, 'registry job emits a matrix using Node');
  execFileSync(process.execPath, ['--input-type=module'], {
    input: script,
    cwd: directory,
    env: { ...process.env, GITHUB_OUTPUT: output },
  });
  const result = fs.readFileSync(output, 'utf8');
  assert.ok(result.startsWith('games='));
  assert.deepEqual(
    JSON.parse(result.slice('games='.length)),
    games.map(({ slug }) => slug),
  );
  assert.match(jobs.registry, /games: \$\{\{ steps\.registry\.outputs\.games \}\}/);
  assert.match(jobs.games, /needs: registry/);
  assert.match(jobs.games, /game: \$\{\{ fromJSON\(needs\.registry\.outputs\.games\) \}\}/);
  assert.match(jobs.games, /uses: \.\/\.github\/workflows\/_game-ci\.yml/);
  assert.match(jobs.games, /with:\n\s+game: \$\{\{ matrix\.game \}\}/);
  assert.match(jobs.games, /fail-fast: false/);
  assert.doesNotMatch(jobs.games, /continue-on-error|exclude:|\bif:/);
});

test('whole-arcade gate rejects failed, skipped or cancelled game and site checks', () => {
  assert.match(jobs.verify, /if: always\(\)/);
  assert.match(jobs.verify, /needs: \[games, arcade\]/);
  assert.match(jobs.verify, /GAMES_RESULT: \$\{\{ needs\.games\.result \}\}/);
  assert.match(jobs.verify, /ARCADE_RESULT: \$\{\{ needs\.arcade\.result \}\}/);
  const script = jobs.verify.match(/run: \|\n([\s\S]+)/)?.[1];
  assert.ok(script);
  for (const games of ['success', 'failure', 'skipped', 'cancelled']) {
    for (const arcade of ['success', 'failure', 'skipped', 'cancelled']) {
      const result = spawnSync('bash', ['-e', '-c', script], {
        env: { ...process.env, GAMES_RESULT: games, ARCADE_RESULT: arcade },
      });
      assert.equal(
        result.status,
        games === 'success' && arcade === 'success' ? 0 : 1,
        `games=${games}, arcade=${arcade}`,
      );
    }
  }
  assert.match(jobs.deploy, /needs: verify/);
  assert.doesNotMatch(jobs.deploy, /always\(\)|continue-on-error/);
});

test('combined site and deployment retain built-output, tooling and browser verification', () => {
  for (const name of ['arcade', 'deploy']) {
    const body = jobs[name];
    for (const gate of [
      'npm ci',
      'arcade-build.mjs --check',
      'arcade-release.mjs validate',
      'test:built',
      'repository-hygiene.mjs',
      'game-workflows.mjs',
      'npm run test:tooling',
      'npm run check',
      'playwright install --with-deps chromium webkit',
      'npm run test:e2e -- --reporter=line',
    ])
      assert.ok(body.includes(gate), `${name} requires ${gate}`);
    assert.ok(
      body.indexOf('arcade-build.mjs --check') < body.indexOf('test:built'),
      `${name} builds before testing generated service workers`,
    );
  }
  assert.match(jobs.arcade, /wrangler deploy --dry-run/);
  assert.match(
    jobs.arcade,
    /Confirm generated output remains ignored[\s\S]*repository-hygiene\.mjs/,
  );
  assert.doesNotMatch(jobs.arcade, /\bneeds:/, 'site checks run even when a game suite fails');
  const scripts = JSON.parse(
    fs.readFileSync(path.join(root, 'game-portfolio/package.json'), 'utf8'),
  ).scripts;
  assert.ok(scripts['test:built'].includes('tools/sw-navigation.test.mjs'));
  assert.ok(scripts['test:tooling'].includes('tools/arcade-ci.test.mjs'));
});
