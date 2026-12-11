import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const template = await readFile(
  new URL('../../../arcade/game-service-worker.js', import.meta.url),
  'utf8',
);

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
}
const integrity = {};
const hash = createHash('sha256').update(template);
const digest = (data) => createHash('sha256').update(data).digest('hex');
for (const path of (await walk('dist')).sort()) {
  if (['/sw.js', '/build-info.json', '/_headers'].some((suffix) => path.endsWith(suffix))) continue;
  const url = './' + relative('dist', path);
  const bytes = await readFile(path);
  integrity[url] = digest(bytes);
  hash.update(url).update(bytes);
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: Object.keys(integrity).length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = digest(info);
const assets = Object.keys(integrity);
const constants = `const PREFIX=${JSON.stringify(pkg.name + '-')}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(assets)}, INTEGRITY=${JSON.stringify(integrity)};`;
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(`${pkg.name}: offline cache ${version}, ${assets.length} verified assets`);
