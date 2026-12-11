import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

async function filesIn(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...(await filesIn(file)));
    else result.push(file);
  }
  return result.sort();
}

const game = JSON.parse(await readFile('package.json', 'utf8')).name;
const template = await readFile(
  new URL('../../../arcade/game-service-worker.js', import.meta.url),
  'utf8',
);
const integrity = {};
const hash = createHash('sha256').update(template);
const digest = (data) => createHash('sha256').update(data).digest('hex');
for (const file of await filesIn('dist')) {
  if (['dist/_headers', 'dist/sw.js', 'dist/build-info.json'].includes(file)) continue;
  const path = './' + file.slice(5);
  const bytes = await readFile(file);
  hash.update(path).update(bytes);
  integrity[path] = digest(bytes);
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game, version, assets: Object.keys(integrity).length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = digest(info);
const constants = `const PREFIX=${JSON.stringify(game + '-')}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(Object.keys(integrity))}, INTEGRITY=${JSON.stringify(integrity)};`;
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(`${game}: offline cache ${version}, ${Object.keys(integrity).length} assets`);
