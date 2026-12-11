import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(file)));
    else files.push(file);
  }
  return files;
}
const worker = await readFile(new URL('./game-worker.js', import.meta.url), 'utf8');
const files = (await walk('dist'))
  .filter((p) => !['dist/sw.js', 'dist/build-info.json', 'dist/_headers'].includes(p))
  .sort();
const hash = createHash('sha256').update(worker),
  integrity = {};
for (const file of files) {
  const url = './' + file.slice(5),
    data = await readFile(file);
  hash.update(url).update(data);
  integrity[url] = createHash('sha256').update(data).digest('hex');
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: files.length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = createHash('sha256').update(info).digest('hex');
const constants =
  'const PREFIX=' +
  JSON.stringify(pkg.name + '-') +
  ', CACHE=PREFIX+' +
  JSON.stringify(version) +
  ', ASSETS=' +
  JSON.stringify(Object.keys(integrity)) +
  ', INTEGRITY=' +
  JSON.stringify(integrity) +
  ';';
await writeFile('dist/sw.js', worker.replace('/* BUILD_CONSTANTS */', constants));
console.log(
  pkg.name +
    ' verified offline cache ' +
    version +
    ', ' +
    Object.keys(integrity).length +
    ' assets',
);
