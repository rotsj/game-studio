import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

async function files(dir) {
  const paths = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) paths.push(...(await files(path)));
    else paths.push(path);
  }
  return paths;
}
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const template = await readFile(
  new URL('../../../arcade/game-service-worker.js', import.meta.url),
  'utf8',
);
const integrity = {};
const versionHash = createHash('sha256').update(template);
for (const path of (await files('dist')).sort()) {
  const name = './' + relative('dist', path).split('\\').join('/');
  if (['./sw.js', './_headers', './build-info.json'].includes(name)) continue;
  const bytes = await readFile(path);
  integrity[name] = createHash('sha256').update(bytes).digest('hex');
  versionHash.update(name).update(bytes);
}
const version = versionHash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: Object.keys(integrity).length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = createHash('sha256').update(info).digest('hex');
const constants = `const PREFIX=${JSON.stringify(pkg.name + '-')}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(Object.keys(integrity))}, INTEGRITY=${JSON.stringify(integrity)};`;
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(pkg.name, version, Object.keys(integrity).length + ' verified offline entries');
