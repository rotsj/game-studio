import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

async function filesIn(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await filesIn(file)));
    else files.push(file);
  }
  return files;
}
const digest = (data) => createHash('sha256').update(data).digest('hex');
const template = await readFile('scripts/offline-worker.js', 'utf8');
const integrity = {};
const hash = createHash('sha256').update(template);
for (const file of (await filesIn('dist')).sort()) {
  if (['dist/sw.js', 'dist/build-info.json', 'dist/_headers'].includes(file)) continue;
  const path = './' + file.slice(5);
  integrity[path] = digest(await readFile(file));
  hash.update(path).update(integrity[path]);
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({
  game: 'corebound',
  version,
  assets: Object.keys(integrity).length + 1,
});
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = digest(info);
const constants = `const PREFIX="corebound-", CACHE=PREFIX+${JSON.stringify(version)}, INTEGRITY=${JSON.stringify(integrity)};`;
await writeFile('dist/sw.js', constants + '\n' + template);
console.log(`Corebound offline build ${version}, ${Object.keys(integrity).length} assets`);
