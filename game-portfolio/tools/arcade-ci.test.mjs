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

test('matrix reads every registry entry, including future games, and reserves shared checks for the combined build', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-matrix-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.mkdirSync(path.join(directory, 'game-portfolio'));
  const games = JSON.parse(fs.readFileSync(path.join(root, 'game-portfolio/games.json'), 'utf8'));
  games.push({ slug: `${games.length + 1}-future-game` });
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
  assert.match(jobs.games, /with:\n\s+game: \$\{\{ matrix\.game \}\}\n\s+browser_only: true/);
  assert.match(jobs.games, /fail-fast: false/);
  assert.doesNotMatch(jobs.games, /continue-on-error|exclude:|\bif:/);
});

test('whole-arcade gate rejects failed, skipped or cancelled game and publish checks', () => {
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
  assert.equal(jobs.deploy, undefined, 'the tested output publishes in the combined-site job');
});

test('combined site runs every shared suite once and deploys its tested output', () => {
  assert.match(workflow, /name: Verify and publish combined site/);
  assert.match(jobs.arcade, /needs: \[registry, games\]/);
  for (const gate of [
    'npm ci',
    'arcade-build.mjs --check',
    'arcade-release.mjs validate',
    'test:built',
    'repository-hygiene.mjs',
    'game-workflows.mjs',
    'npm run test:tooling',
    'npm run check:app',
    'playwright install --with-deps chromium webkit',
    'npm run test:e2e -- --reporter=line',
  ])
    assert.ok(jobs.arcade.includes(gate), `combined site requires ${gate}`);
  for (const suite of [
    'arcade-build.mjs --check',
    'npm run test:built',
    'npm run test:tooling',
    'npm run check:app',
    'npm run test:e2e -- --reporter=line',
  ])
    assert.equal(
      jobs.arcade.split(suite).length - 1,
      1,
      `${suite} runs exactly once in the combined job`,
    );
  for (const duplicate of [
    /run: npm run check\n/,
    /Rebuild and retest/,
    /Checkout exactly the verified commit/,
  ])
    assert.doesNotMatch(jobs.arcade, duplicate, `${duplicate} is not repeated`);
  assert.ok(
    jobs.arcade.indexOf('arcade-build.mjs --check') < jobs.arcade.indexOf('test:built'),
    'builds before testing generated service workers',
  );
  assert.match(jobs.arcade, /wrangler deploy --dry-run/);
  assert.match(
    jobs.arcade,
    /Confirm generated output remains ignored[\s\S]*repository-hygiene\.mjs/,
  );
  assert.match(jobs.arcade, /if: env\.DEPLOY_ARCADE == 'true'/);
  assert.doesNotMatch(jobs.arcade, /^    if:/m, 'combined checks default to requiring the matrix');
  assert.doesNotMatch(jobs.arcade, /continue-on-error|always\(\)|failure\(\)/);
  assert.match(
    jobs.arcade,
    /group: \$\{\{ needs\.registry\.outputs\.deploy == 'true' && 'workers-production-small-worlds-arcade' \|\| format\('arcade-verification-\{0\}', github\.run_id\) \}\}/,
  );
  assert.match(
    jobs.arcade,
    /name: \$\{\{ needs\.registry\.outputs\.deploy == 'true' && 'production' \|\| 'verification' \}\}/,
  );
  assert.match(
    jobs.arcade,
    /id: current[\s\S]*?ci-release\.mjs current[\s\S]*?Deploy to Cloudflare Workers\n\s+if: env\.DEPLOY_ARCADE == 'true' && steps\.current\.outputs\.current == 'true'/,
  );
  assert.match(
    jobs.arcade,
    /Verify production serves this combined build\n\s+if: env\.DEPLOY_ARCADE == 'true' && steps\.current\.outputs\.current == 'true'/,
  );
  const afterIntegratedBrowserTest = jobs.arcade.slice(
    jobs.arcade.indexOf('npm run test:e2e -- --reporter=line'),
  );
  assert.doesNotMatch(afterIntegratedBrowserTest, /actions\/checkout|arcade-build\.mjs --check/);
  const toolingScripts = JSON.parse(
    fs.readFileSync(path.join(root, 'game-portfolio/package.json'), 'utf8'),
  ).scripts;
  const arcadeScripts = JSON.parse(
    fs.readFileSync(path.join(root, 'game-portfolio/arcade/package.json'), 'utf8'),
  ).scripts;
  assert.ok(toolingScripts['test:built'].includes('tools/sw-navigation.test.mjs'));
  assert.ok(toolingScripts['test:tooling'].includes('tools/arcade-ci.test.mjs'));
  assert.equal(arcadeScripts['check:app'], 'tsc --noEmit && vitest run');
});
