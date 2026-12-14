import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import {
  createLibrary,
  gamePath,
  aggregateHeaders,
  finalizeGame,
  buildSite,
} from './arcade-build.mjs';

const game = { slug: '01-tideglass', name: 'Tideglass' };
const entry = {
  slug: game.slug,
  category: 'Puzzle',
  genre: 'Water puzzle',
  description: 'Connect the ports.',
};

test('a clean checkout prepares game evidence before checks and produces a verified aggregate', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'arcade-clean-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const arcade = path.join(root, 'arcade'),
    cwd = path.join(root, 'games', game.slug);
  await fs.mkdir(path.join(arcade, 'public'), { recursive: true });
  await fs.mkdir(path.join(cwd, 'dist'), { recursive: true });
  await fs.writeFile(path.join(root, 'games.json'), JSON.stringify([game]));
  await fs.writeFile(path.join(arcade, 'catalog.json'), JSON.stringify([entry]));
  await fs.writeFile(
    path.join(arcade, 'public/index.html'),
    '<html>Library __ARCADE_VERSION__ __GAME_COUNT__ of __GAME_COUNT__</html>',
  );
  await fs.copyFile(
    new URL('../arcade/public/updates.js', import.meta.url),
    path.join(arcade, 'public/updates.js'),
  );
  await fs.writeFile(
    path.join(cwd, 'dist/index.html'),
    '<html><head></head><body>Game</body></html>',
  );
  await fs.writeFile(path.join(cwd, 'dist/_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
  for (const file of ['game-navigation.js', 'game-service-worker.js'])
    await fs.copyFile(new URL(`../arcade/${file}`, import.meta.url), path.join(arcade, file));
  await assert.rejects(fs.stat(path.join(cwd, 'evidence')));
  const commands = [];
  const info = await buildSite({
    root,
    check: true,
    run: async (_command, args, workingDirectory) => {
      assert.equal(workingDirectory, cwd);
      assert.equal((await fs.stat(path.join(cwd, 'evidence'))).isDirectory(), true);
      if (args[1] === 'test') {
        assert.deepEqual(args, ['run', 'test', '--', '--maxWorkers=1']);
        await fs.writeFile(path.join(cwd, 'evidence/audit.json'), '{}');
      }
      commands.push(args[1]);
    },
  });
  assert.deepEqual(commands, ['lint', 'typecheck', 'test', 'build']);
  assert.equal(info.verifiedGames, true);
  assert.equal(info.games[0].path, '/games/tideglass/');
  assert.equal(
    await fs.readFile(path.join(arcade, 'dist/index.html'), 'utf8'),
    `<html>Library ${info.version} 1 of 1</html>`,
  );
});

test('registry produces canonical routes and requires complete, unambiguous metadata', () => {
  assert.equal(gamePath(game.slug), '/games/tideglass/');
  for (const slug of ['../oops', '01-../oops', '01-Tideglass', '/01-tideglass'])
    assert.throws(() => gamePath(slug));
  const [record] = createLibrary([game], [entry]);
  assert.equal(record.url, '/games/tideglass/');
  assert.equal(record.icon, '/games/tideglass/icon-512.png');
  assert.throws(() => createLibrary([game], []), /every game/);
  assert.throws(
    () => createLibrary([game, { ...game, slug: '02-tideglass' }], [entry, entry]),
    /Duplicate/,
  );
  assert.throws(() => createLibrary([game], [{ ...entry, category: '' }]), /category/);
  assert.throws(() => createLibrary([game], [{ ...entry, slug: '02-other' }]), /unknown/);
});

test('header policies remain scoped and fit one shared ruleset', () => {
  const source =
    '/*\n  X-Content-Type-Options: nosniff\n/sw.js\n  Cache-Control: no-cache\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n';
  const headers = aggregateHeaders(Array(100).fill(source));
  assert.match(headers, /^\/\*\n  X-Content-Type-Options/);
  assert.match(headers, /\/games\/:game\/sw.js/);
  assert.match(headers, /\/games\/:game\/assets\/\*/);
  for (const route of [
    '/index.html',
    '/updates.js',
    '/site-build.json',
    '/games/:game/build-info.json',
  ])
    assert.ok(headers.includes(`${route}\n  Cache-Control: no-cache`));
  assert.ok(headers.split('\n').filter((line) => line.startsWith('/')).length < 100);
  assert.throws(
    () => aggregateHeaders([source, source.replace('nosniff', 'different')]),
    /policies/,
  );
});

test('aggregate finalization rehashes navigation and each offline asset without changing standalone source', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'arcade-build-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const source = path.join(directory, 'source'),
    output = path.join(directory, 'output');
  await fs.mkdir(source);
  await fs.writeFile(
    path.join(source, 'index.html'),
    '<html><head></head><body>Game</body></html>',
  );
  await fs.writeFile(path.join(source, '_headers'), 'old policy');
  await fs.writeFile(path.join(source, 'build-info.json'), '{"old":true}');
  await fs.writeFile(path.join(source, 'sw.js'), 'old worker');
  await fs.cp(source, output, { recursive: true });
  const template = await fs.readFile(
    new URL('../arcade/game-service-worker.js', import.meta.url),
    'utf8',
  );
  const navigation = 'document.title = "Game";';
  const info = await finalizeGame(output, game, template, navigation, '// update checks');
  assert.equal(await fs.readFile(path.join(source, 'sw.js'), 'utf8'), 'old worker');
  assert.match(await fs.readFile(path.join(output, 'index.html'), 'utf8'), /\.\/arcade-nav.js/);
  await assert.rejects(fs.stat(path.join(output, '_headers')));
  const worker = await fs.readFile(path.join(output, 'sw.js'), 'utf8');
  const constants = vm.runInNewContext(
    `${worker.split('\n')[0]} ({PREFIX,CACHE,ASSETS,INTEGRITY})`,
  );
  assert.equal(constants.PREFIX, 'small-worlds-01-tideglass-');
  assert.equal(constants.CACHE, constants.PREFIX + info.version);
  assert.ok(constants.ASSETS.includes('./arcade-nav.js'));
  assert.ok(constants.ASSETS.includes('./arcade-updates.js'));
  assert.ok(constants.ASSETS.includes('./build-info.json'));
  assert.ok(!constants.ASSETS.includes('./sw.js'));
  for (const asset of constants.ASSETS) {
    const bytes = await fs.readFile(path.join(output, asset));
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      constants.INTEGRITY[asset],
      asset,
    );
  }
  assert.equal(
    JSON.parse(await fs.readFile(path.join(output, 'build-info.json'))).version,
    info.version,
  );
});

test('a failed scoped install bounds downloads and removes only its new cache', async () => {
  const worker = await fs.readFile(
    new URL('../arcade/game-service-worker.js', import.meta.url),
    'utf8',
  );
  const assets = Array.from({ length: 18 }, (_, i) => './asset-' + i);
  const digest = createHash('sha256').update('good').digest('hex');
  const integrity = Object.fromEntries(assets.map((asset) => [asset, digest]));
  for (const existing of [false, true]) {
    const stored = new Set(['demo-previous', 'other-game']);
    if (existing) stored.add('demo-next');
    let install;
    let active = 0;
    let peak = 0;
    let downloaded = 0;
    const cache = { put: async () => assert.ok(stored.has('demo-next')) };
    vm.runInNewContext(worker, {
      CACHE: 'demo-next',
      ASSETS: assets,
      INTEGRITY: integrity,
      self: {
        registration: { scope: 'https://example.test/games/demo/' },
        addEventListener(name, handler) {
          if (name === 'install') install = handler;
        },
      },
      caches: {
        has: async (name) => stored.has(name),
        open: async (name) => {
          stored.add(name);
          return cache;
        },
        delete: async (name) => stored.delete(name),
      },
      crypto: globalThis.crypto,
      URL,
      Request,
      Response,
      fetch: async (request) => {
        downloaded++;
        peak = Math.max(peak, ++active);
        await new Promise(setImmediate);
        active--;
        return new Response(request.url.endsWith('/asset-6') ? 'bad' : 'good');
      },
    });
    let finished;
    install({ waitUntil: (promise) => (finished = promise) });
    await assert.rejects(finished, /Incomplete game update/);
    assert.ok(peak >= 1 && peak <= 4);
    assert.ok(downloaded < assets.length);
    assert.deepEqual(
      [...stored],
      existing ? ['demo-previous', 'other-game', 'demo-next'] : ['demo-previous', 'other-game'],
    );
  }
});

test('every registered game has catalog metadata and its original shared hosting policy', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const games = JSON.parse(await fs.readFile(path.join(root, 'games.json')));
  const catalog = JSON.parse(await fs.readFile(path.join(root, 'arcade/catalog.json')));
  assert.equal(createLibrary(games, catalog).length, games.length);
  aggregateHeaders(
    await Promise.all(
      games.map((game) =>
        fs.readFile(path.join(root, 'games', game.slug, 'public/_headers'), 'utf8'),
      ),
    ),
  );
});
