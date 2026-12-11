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
// Use the shipped arcade verifier in the standalone scope as well. Keep the
// established standalone cache prefix so pending updates retire older versions.
const template = await readFile(
  new URL('../../../arcade/game-service-worker.js', import.meta.url),
  'utf8',
);
const files = (await walk('dist'))
  .filter((p) => !['/sw.js', '/_headers', '/build-info.json'].some((suffix) => p.endsWith(suffix)))
  .sort();
const hash = createHash('sha256').update(template),
  integrity = {};
for (const p of files) {
  const data = await readFile(p),
    path = './' + p.slice(5);
  hash.update(path).update(data);
  integrity[path] = createHash('sha256').update(data).digest('hex');
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: files.length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = createHash('sha256').update(info).digest('hex');
const urls = Object.keys(integrity);
const constants = `const PREFIX=${JSON.stringify(pkg.name + '-')}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};`;
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
