import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { format } from 'prettier';
import { workflowFor, manualTriggerFor } from './game-workflows.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const workflowDir = path.join(root, '.github', 'workflows');
const games = JSON.parse(fs.readFileSync(path.join(root, 'game-portfolio', 'games.json'), 'utf8'));
const wrappers = games.map((game) => `${game.slug}.yml`);

const readWorkflow = (name) => fs.readFileSync(path.join(workflowDir, name), 'utf8');
const pathsIn = (source) =>
  [...source.matchAll(/^\s*paths:\s*\[([^\]]*)\]$/gm)].map((match) =>
    match[1].split(',').map((entry) => entry.trim().replace(/^['"]|['"]$/g, '')),
  );
const actionRefs = (source) =>
  [...source.matchAll(/^\s*uses:\s*(actions\/[^@\s]+)@([^\s#]+)/gm)].map((match) => ({
    action: match[1],
    ref: match[2],
  }));

test('generator produces exactly one isolated wrapper for every manifest game', () => {
  const actual = fs
    .readdirSync(workflowDir)
    .filter((file) => /^\d\d-.*\.yml$/.test(file))
    .sort();
  assert.deepEqual(actual, [...wrappers].sort());
  assert.equal(new Set(actual).size, games.length);

  for (const game of games) {
    const source = readWorkflow(`${game.slug}.yml`);
    assert.equal(source, workflowFor(game), `${game.slug} must match the generator`);
    assert.deepEqual(pathsIn(source), [
      [`game-portfolio/games/${game.slug}/**`],
      [`game-portfolio/games/${game.slug}/**`],
    ]);
    assert.equal(source.includes('.github/workflows/'), true, 'wrapper calls the reusable job');
    assert.match(source, /workflow_dispatch:\s*\n\npermissions:/);
    assert.match(source, /cancel-in-progress: true/);
    assert.doesNotMatch(source, /deploy|secrets:/i);
  }
});

test('workflows parse as YAML and never use artifact actions', async () => {
  for (const name of [...wrappers, '_game-ci.yml', 'repository-policy.yml', 'arcade.yml']) {
    const source = readWorkflow(name);
    await format(source, { parser: 'yaml' });
    assert.doesNotMatch(source, /actions\/(?:upload|download)-artifact@/);
  }
});

test('reusable game job retains every verification gate without deployment access', () => {
  const source = readWorkflow('_game-ci.yml');
  const jobs = source.split('\njobs:\n')[1];
  assert.deepEqual(
    [...jobs.matchAll(/^  ([a-z-]+):$/gm)].map((match) => match[1]),
    ['verify'],
  );
  assert.doesNotMatch(source, /deploy|secrets:|CLOUDFLARE|environment:/i);
  assert.match(source, /ci-release\.mjs validate/);
  for (const command of [
    'npm ci',
    'mkdir -p evidence',
    'npm run lint',
    'npm run typecheck',
    'npm test',
    'npm run build',
  ])
    assert.ok(source.includes(`run: ${command}\n`), `${command} remains required`);
  assert.match(source, /playwright install --with-deps chromium webkit/);
  assert.match(source, /xvfb-run --auto-servernum npm run test:e2e -- --reporter=line/);
  assert.match(source, /Confirm generated output remains ignored[\s\S]*?repository-hygiene\.mjs/);
  assert.match(source, /package-manager-cache: false/);
  assert.doesNotMatch(source, /^\s*cache:/m);

  const refs = actionRefs(source);
  assert.ok(refs.length > 0, 'reusable workflow must use pinned GitHub actions');
  for (const { action, ref } of refs)
    assert.match(ref, /^[a-f0-9]{40}$/, `${action} must be pinned by full commit SHA`);
});

test('shared entry exposes a verification-only game dropdown', () => {
  const source = readWorkflow('_game-ci.yml');
  assert.ok(source.includes(manualTriggerFor(games)));
  assert.match(source, /workflow_dispatch:[\s\S]*?game:[\s\S]*?type: choice/);
  assert.doesNotMatch(source, /deploy/i);
  assert.match(source, /workflow_call:/);
  const choices = [...source.matchAll(/^          - (\d\d-[a-z-]+)$/gm)].map((m) => m[1]);
  assert.deepEqual(
    choices,
    games.map((g) => g.slug),
  );
});

test('only the combined arcade workflow can publish to Cloudflare', () => {
  for (const name of fs.readdirSync(workflowDir).filter((file) => /\.ya?ml$/.test(file))) {
    const source = readWorkflow(name);
    assert.doesNotMatch(source, /ci-release\.mjs (?:deploy|verify)|wrangler pages/);
    if (name === 'arcade.yml') {
      assert.match(source, /arcade-release\.mjs deploy/);
      assert.match(source, /secrets\.CLOUDFLARE_API_TOKEN/);
    } else {
      assert.doesNotMatch(
        source,
        /secrets\.CLOUDFLARE_|arcade-release\.mjs deploy|wrangler deploy/,
      );
    }
  }
});
