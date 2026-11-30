import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { affected } from './affected.mjs';

const root = path.resolve(import.meta.dirname, '..');
const games = JSON.parse(fs.readFileSync(path.join(root, 'games.json')));
const slugs = games.map(({ slug }) => slug);

test('changes isolate one game', () =>
  assert.deepEqual(affected(['game-portfolio/games/03-rookwake/src/main.ts']), ['03-rookwake']));
test('independent games form a stable matrix', () =>
  assert.deepEqual(
    affected([
      'game-portfolio/games/08-cairnfall/src/rules.ts',
      'game-portfolio/games/01-tideglass/public/icon.svg',
    ]),
    ['01-tideglass', '08-cairnfall'],
  ));
test('shared tooling and workflow changes validate every manifest game', () => {
  assert.ok(slugs.length >= 20);
  assert.deepEqual(affected(['game-portfolio/tools/check.mjs']), slugs);
  assert.deepEqual(affected(['.github/workflows/_game-ci.yml']), slugs);
});

for (const slug of slugs.slice(10))
  test(`${slug} source paths isolate that game`, () =>
    assert.deepEqual(affected([`game-portfolio/games/${slug}/src/main.ts`]), [slug]));

test('every manifest game has a standalone package and its paths resolve dynamically', () => {
  for (const slug of slugs) {
    const directory = path.join(root, 'games', slug);
    assert.ok(fs.statSync(directory).isDirectory(), `${slug}: missing game directory`);
    assert.ok(fs.existsSync(path.join(directory, 'package.json')), `${slug}: missing package.json`);
    assert.deepEqual(affected([`game-portfolio/games/${slug}/package.json`]), [slug]);
  }
});

test('empty diff creates no jobs', () => assert.deepEqual(affected([]), []));
