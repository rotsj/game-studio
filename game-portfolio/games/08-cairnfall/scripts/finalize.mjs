import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
}
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8');
const integrity = {};
const hash = createHash('sha256').update(template);
const digest = (data) => createHash('sha256').update(data).digest('hex');
for (const file of (await walk('dist')).sort()) {
  if (['/sw.js', '/_headers', '/build-info.json'].some((name) => file.endsWith(name))) continue;
  const path = './' + file.slice(5),
    data = await readFile(file);
  hash.update(path).update(data);
  integrity[path] = digest(data);
}
const version = hash.digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: Object.keys(integrity).length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = digest(info);
const urls = Object.keys(integrity);
const constants =
  'const PREFIX=' +
  JSON.stringify(pkg.name + '-') +
  ', CACHE=PREFIX+' +
  JSON.stringify(version) +
  ', ASSETS=' +
  JSON.stringify(urls) +
  ', INTEGRITY=' +
  JSON.stringify(integrity) +
  ';';
await writeFile('dist/sw.js', template.replace('/* BUILD_CONSTANTS */', constants));
console.log(pkg.name + ': ' + urls.length + ' verified offline assets, ' + version);
