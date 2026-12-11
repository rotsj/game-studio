import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

async function walk(dir) {
  const paths = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) paths.push(...(await walk(path)));
    else paths.push(path);
  }
  return paths;
}
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const generated = new Set(['dist/sw.js', 'dist/_headers', 'dist/build-info.json']);
const files = (await walk('dist')).filter((path) => !generated.has(path)).sort();
const hash = createHash('sha256').update(template),
  integrity = {};
const sha = (data) => createHash('sha256').update(data).digest('hex');
for (const file of files) {
  const path = './' + relative('dist', file),
    data = await readFile(file);
  integrity[path] = sha(data);
  hash.update(path).update(data);
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: files.length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = sha(info);
const urls = Object.keys(integrity);
const proofs = Object.fromEntries(
  urls.map((url) => [url, 'sha256-' + Buffer.from(integrity[url], 'hex').toString('base64')]),
);
const constants = `const PREFIX=${JSON.stringify(pkg.name + '-')}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)}, PROOFS=${JSON.stringify(proofs)};`;
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
