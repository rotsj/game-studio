import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(file)));
    else files.push(file);
  }
  return files;
}
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const files = (await walk('dist'))
  .filter((file) => !['dist/sw.js', 'dist/_headers', 'dist/build-info.json'].includes(file))
  .sort();
const hash = createHash('sha256').update(await readFile(import.meta.filename));
const integrity = {};
for (const file of files) {
  const data = await readFile(file);
  const url = './' + file.slice(5);
  hash.update(url).update(data);
  integrity[url] = createHash('sha256').update(data).digest('hex');
}
const version = hash.digest('hex').slice(0, 16);
const urls = Object.keys(integrity);
const sw = `const PREFIX=${JSON.stringify(pkg.name + '-')}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};
const scope = self.registration.scope;
const known = new Map(ASSETS.map(path => [new URL(path, scope).pathname, path]));
function installRequest(path) {
  const bytes = INTEGRITY[path].match(/../g).map(pair => parseInt(pair, 16));
  return new Request(new URL(path, scope), {
    cache: 'reload', integrity: 'sha256-' + btoa(String.fromCharCode(...bytes))
  });
}
async function intact(response, path) {
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === INTEGRITY[path];
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(installRequest))));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const path = known.get(new URL(request.url).pathname);
  if (!path && request.mode !== 'navigate') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (path) {
      // A module request may include Origin while cache.addAll's static GET did not.
      // Compare verified release bytes across those request-header variants.
      const options = { ignoreSearch: true, ignoreVary: true };
      const hit = await cache.match(request, options);
      if (hit && await intact(hit, path)) return hit;
      if (hit) await cache.delete(request, options);
    }
    try {
      const response = await fetch(request);
      if (path && response.ok && await intact(response, path)) await cache.put(request, response.clone());
      return response;
    } catch {
      if (request.mode === 'navigate') {
        const shell = await cache.match(new URL('./index.html', scope), { ignoreVary: true });
        if (shell) return shell;
      }
      return new Response('Offline asset unavailable. Reconnect once to repair the installation.', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});
`;
await writeFile('dist/sw.js', sw);
await writeFile(
  'dist/build-info.json',
  JSON.stringify({ game: pkg.name, version, assets: urls.length }),
);
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
