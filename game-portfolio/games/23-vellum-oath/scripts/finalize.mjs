import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
async function walk(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...(await walk(p)));
    else result.push(p);
  }
  return result;
}
const files = (await walk('dist'))
  .filter(
    (p) => !p.endsWith('/sw.js') && !p.endsWith('/_headers') && !p.endsWith('/build-info.json'),
  )
  .sort();
const template = await readFile('../../arcade/game-service-worker.js', 'utf8');
const hash = createHash('sha256').update(template),
  integrity = {};
for (const p of files) {
  const data = await readFile(p);
  hash.update(p.slice(5)).update(data);
  integrity['./' + p.slice(5)] = createHash('sha256').update(data).digest('hex');
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: files.length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = createHash('sha256').update(info).digest('hex');
const urls = Object.keys(integrity);
const prefix = pkg.name + '-';
const constants = `const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};`;
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
