import { execFile as exec } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs/promises';
import path from 'node:path';

const execFile = promisify(exec);
const ROOT = path.resolve(import.meta.dirname, '..');
const digest = (data) => createHash('sha256').update(data).digest('hex');

export function gamePath(slug) {
  if (!/^\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid game slug: ${slug}`);
  return `/games/${slug.slice(3)}/`;
}

export function createLibrary(games, catalog) {
  if (!Array.isArray(games) || !games.length || !Array.isArray(catalog))
    throw new Error('Empty game registry or invalid catalog');
  const slugs = new Set(games.map((game) => game.slug));
  const routes = new Set(games.map((game) => gamePath(game.slug)));
  if (slugs.size !== games.length || routes.size !== games.length)
    throw new Error('Duplicate game slug or route');
  if (
    catalog.length !== games.length ||
    new Set(catalog.map((entry) => entry.slug)).size !== games.length
  )
    throw new Error('Catalog must describe every game exactly once');
  if (catalog.some((entry) => !slugs.has(entry.slug)))
    throw new Error('Catalog has an unknown game');
  return games.map((game) => {
    const entry = catalog.find((item) => item.slug === game.slug);
    for (const field of ['category', 'genre', 'description']) {
      if (typeof entry?.[field] !== 'string' || !entry[field].trim())
        throw new Error(`${game.slug}: missing ${field}`);
    }
    return {
      ...entry,
      ...game,
      url: gamePath(game.slug),
      icon: `${gamePath(game.slug)}icon-512.png`,
    };
  });
}

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Symlinks cannot be published: ${file}`);
    if (entry.isDirectory()) files.push(...(await walk(file)));
    else files.push(file);
  }
  return files;
}

export function aggregateHeaders(headers) {
  if (!headers.length || headers.some((value) => value.trim() !== headers[0].trim()))
    throw new Error(
      'Game hosting headers differ; review and merge their policies before publishing',
    );
  // All current game policies are identical. Named placeholders keep the aggregate
  // below Cloudflare's 100-rule limit while preserving each game's policy.
  return (
    headers[0].replace(/^\/(?!\*\s*$)(.*)$/gm, '/games/:game/$1') +
    '\n' +
    [
      '/',
      '/index.html',
      '/app.js',
      '/styles.css',
      '/updates.js',
      '/site-build.json',
      '/library.json',
      '/games/:game/',
      '/games/:game/build-info.json',
      '/games/:game/arcade-nav.js',
      '/games/:game/arcade-updates.js',
    ]
      .map((route) => `${route}\n  Cache-Control: no-cache\n`)
      .join('')
  );
}

export async function finalizeGame(directory, game, template, navigation, updates) {
  const htmlFile = path.join(directory, 'index.html');
  const html = await fs.readFile(htmlFile, 'utf8');
  if (!html.includes('</head>')) throw new Error(`${game.slug}: missing HTML head`);
  await fs.writeFile(
    htmlFile,
    html.replace('</head>', '<script type="module" src="./arcade-nav.js"></script></head>'),
  );
  await fs.writeFile(path.join(directory, 'arcade-nav.js'), navigation);
  await fs.writeFile(path.join(directory, 'arcade-updates.js'), updates);
  await fs.rm(path.join(directory, '_headers'), { force: true });
  await fs.rm(path.join(directory, 'build-info.json'), { force: true });
  const manifestFile = path.join(directory, 'manifest.webmanifest');
  try {
    const manifest = JSON.parse(await fs.readFile(manifestFile, 'utf8'));
    manifest.id = gamePath(game.slug);
    manifest.start_url = './';
    manifest.scope = './';
    await fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
  } catch {
    // Minimal fixtures in unit tests may omit manifest.webmanifest.
  }
  const files = (await walk(directory)).filter((file) => !file.endsWith('/sw.js'));
  const integrity = {},
    hash = createHash('sha256').update(template);
  for (const file of files) {
    const relative = './' + path.relative(directory, file).split(path.sep).join('/');
    const data = await fs.readFile(file);
    integrity[relative] = digest(data);
    hash.update(relative).update(data);
  }
  const version = hash.digest('hex').slice(0, 16);
  const info = JSON.stringify({
    game: game.slug.slice(3),
    slug: game.slug,
    version,
    assets: files.length + 1,
  });
  await fs.writeFile(path.join(directory, 'build-info.json'), info);
  integrity['./build-info.json'] = digest(info);
  const prefix = `small-worlds-${game.slug}-`;
  const constants = `const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(Object.keys(integrity))}, INTEGRITY=${JSON.stringify(integrity)};`;
  await fs.writeFile(
    path.join(directory, 'sw.js'),
    template.replace('/* BUILD_CONSTANTS */', constants),
  );
  return { slug: game.slug, path: gamePath(game.slug), version };
}

export async function buildSite(options = {}) {
  const root = options.root ?? ROOT;
  const directory = path.join(root, 'arcade'),
    output = path.join(directory, 'dist');
  const games = JSON.parse(await fs.readFile(path.join(root, 'games.json'), 'utf8'));
  const catalog = JSON.parse(await fs.readFile(path.join(directory, 'catalog.json'), 'utf8'));
  const library = createLibrary(games, catalog);
  const run =
    options.run ??
    (async (command, args, cwd) => {
      try {
        await execFile(command, args, { cwd, maxBuffer: 8 * 1024 * 1024 });
      } catch (error) {
        throw new Error(
          `${cwd}: ${command} ${args.join(' ')}\n${error.stdout ?? ''}\n${error.stderr ?? error.message}`,
        );
      }
    });
  if (options.check && options.assembleOnly)
    throw new Error('Verification requires fresh game builds');
  if (!options.assembleOnly) {
    // Two independent games at a time, with one Vitest worker each. Avoid nested
    // worker pools competing for the same CI CPUs and inflating test deadlines.
    let cursor = 0;
    await Promise.all(
      Array.from({ length: 2 }, async () => {
        while (cursor < games.length) {
          const game = games[cursor++],
            cwd = path.join(root, 'games', game.slug);
          if (options.install) await run('npm', ['ci'], cwd);
          if (options.check) await fs.mkdir(path.join(cwd, 'evidence'), { recursive: true });
          if (options.check)
            for (const command of ['lint', 'typecheck', 'test'])
              await run(
                'npm',
                ['run', command, ...(command === 'test' ? ['--', '--maxWorkers=1'] : [])],
                cwd,
              );
          await run('npm', ['run', 'build'], cwd);
          console.log(`${options.check ? 'Verified and built' : 'Built'} ${game.slug}`);
        }
      }),
    );
  }
  const headers = await Promise.all(
    games.map((game) =>
      fs.readFile(path.join(root, 'games', game.slug, 'dist', '_headers'), 'utf8'),
    ),
  );
  const mergedHeaders = aggregateHeaders(headers);
  const [template, navigation, updates] = await Promise.all([
    fs.readFile(path.join(directory, 'game-service-worker.js'), 'utf8'),
    fs.readFile(path.join(directory, 'game-navigation.js'), 'utf8'),
    fs.readFile(path.join(directory, 'public/updates.js'), 'utf8'),
  ]);
  await fs.rm(output, { recursive: true, force: true });
  await fs.cp(path.join(directory, 'public'), output, { recursive: true });
  const versions = [];
  for (const game of games) {
    const destination = path.join(output, gamePath(game.slug));
    await fs.cp(path.join(root, 'games', game.slug, 'dist'), destination, { recursive: true });
    versions.push(await finalizeGame(destination, game, template, navigation, updates));
  }
  await fs.writeFile(path.join(output, 'library.json'), JSON.stringify(library));
  await fs.writeFile(path.join(output, '_headers'), mergedHeaders);
  const files = await walk(output);
  if (files.length > 20000) throw new Error('Site exceeds the free static asset file count');
  const hash = createHash('sha256');
  let bytes = 0;
  for (const file of files) {
    const data = await fs.readFile(file);
    if (data.length > 25 * 1024 * 1024) throw new Error(`Asset exceeds 25 MiB: ${file}`);
    bytes += data.length;
    hash.update(path.relative(output, file)).update(data);
  }
  const info = {
    version: hash.digest('hex').slice(0, 16),
    games: versions,
    verifiedGames: Boolean(options.check),
  };
  // Fingerprint the inputs with a stable placeholder, then embed the result. The
  // open library can compare this baseline with a future deployment's manifest.
  const indexFile = path.join(output, 'index.html');
  const index = await fs.readFile(indexFile, 'utf8');
  if (!index.includes('__ARCADE_VERSION__')) throw new Error('Library version placeholder missing');
  await fs.writeFile(
    indexFile,
    index
      .replace('__ARCADE_VERSION__', info.version)
      .replaceAll('__GAME_COUNT__', String(library.length)),
  );
  await fs.writeFile(path.join(output, 'site-build.json'), JSON.stringify(info));
  console.log(
    `Small Worlds: ${games.length} games, ${files.length + 1} files, ${(bytes / 1048576).toFixed(1)} MiB, version ${info.version}`,
  );
  return info;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const allowed = ['--check', '--install', '--assemble-only'];
  try {
    if (args.some((arg) => !allowed.includes(arg)))
      throw new Error(`Usage: node tools/arcade-build.mjs ${allowed.join(' ')}`);
    await buildSite({
      check: args.includes('--check'),
      install: args.includes('--install'),
      assembleOnly: args.includes('--assemble-only'),
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
