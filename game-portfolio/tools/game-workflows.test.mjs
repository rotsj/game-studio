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
    assert.match(source, /workflow_dispatch:\n    inputs:\n      deploy:[\s\S]*?default: false/);
    assert.match(
      source,
      /deploy: \$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.deploy == true \}\}/,
    );
  }
});

test('workflows parse as YAML and never use artifact actions', async () => {
  for (const name of [...wrappers, '_game-ci.yml', 'repository-policy.yml']) {
    const source = readWorkflow(name);
    await format(source, { parser: 'yaml' });
    assert.doesNotMatch(source, /actions\/(?:upload|download)-artifact@/);
  }
});

test('reusable job pins actions, avoids package caches, and gates Cloudflare on verified current main', () => {
  const source = readWorkflow('_game-ci.yml');
  assert.match(source, /needs: verify/);
  assert.match(
    source,
    /if: inputs\.deploy && github\.event_name == 'workflow_dispatch' && github\.ref == 'refs\/heads\/main/,
  );
  assert.match(source, /package-manager-cache: false/);
  assert.doesNotMatch(source, /^\s*cache:/m);
  assert.match(source, /id: current[\s\S]*?ci-release\.mjs current/);
  assert.match(
    source,
    /Deploy to Cloudflare Pages[\s\S]*?steps\.current\.outputs\.current == 'true'/,
  );
  assert.match(
    source,
    /Verify production serves this build[\s\S]*?steps\.current\.outputs\.current == 'true'/,
  );

  const refs = actionRefs(source);
  assert.ok(refs.length > 0, 'reusable workflow must use pinned GitHub actions');
  for (const { action, ref } of refs)
    assert.match(ref, /^[a-f0-9]{40}$/, `${action} must be pinned by full commit SHA`);
});


test('shared entry exposes a manual game dropdown with deployment off by default', () => {
  const source = readWorkflow('_game-ci.yml');
  assert.ok(source.includes(manualTriggerFor(games)));
  assert.match(source, /workflow_dispatch:[\s\S]*?game:[\s\S]*?type: choice/);
  assert.match(source, /workflow_dispatch:[\s\S]*?deploy:[\s\S]*?default: false/);
  assert.match(source, /workflow_call:/);
  const choices = [...source.matchAll(/^          - (\d\d-[a-z-]+)$/gm)].map(m=>m[1]);
  assert.deepEqual(choices, games.map(g=>g.slug));
});
