import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const pkg=JSON.parse(await readFile('package.json','utf8'));
async function walk(dir) { const result=[]; for(const entry of await readdir(dir,{withFileTypes:true})) { const p=join(dir,entry.name); if(entry.isDirectory())result.push(...await walk(p));else result.push(p); } return result; }
const files=(await walk('dist')).filter(p=>!p.endsWith('/sw.js')&&!p.endsWith('/_headers')).sort();
const hash=createHash('sha256').update('canonical-asset-keys-v3'), integrity={}; for(const p of files){const data=await readFile(p);hash.update(data);integrity['./'+p.slice(5)]=createHash('sha256').update(data).digest('hex');}
const version=hash.digest('hex').slice(0,16);
const urls=files.map(p=>'./'+p.slice(5));
const prefix=pkg.name+'-';
const sw=`const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};
async function intact(response,path){const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===INTEGRITY[path];}
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache = await caches.open(CACHE);
  const pathname = new URL(event.request.url).pathname;
  const path = ASSETS.find(asset => new URL(asset, self.registration.scope).pathname === pathname);
  // Match the precache request even when module or stylesheet requests send a different Origin.
  const key = path && new URL(path, self.registration.scope).href;
  const hit = key && await cache.match(key);
  if (hit && await intact(hit, path)) {
    return event.request.mode === 'navigate'
      ? new Response(hit.body, {status: hit.status, statusText: hit.statusText, headers: hit.headers})
      : hit;
  }
  if (hit) await cache.delete(key);
  try {
    const response = await fetch(event.request);
    if (key && response.ok && await intact(response, path)) await cache.put(key, response.clone());
    return response;
  } catch {
    if (event.request.mode === 'navigate') {
      const shell = await cache.match(new URL('./index.html', self.registration.scope));
      if (shell && await intact(shell, './index.html'))
        return new Response(shell.body, {status: shell.status, statusText: shell.statusText, headers: shell.headers});
    }
    return new Response('Offline asset unavailable. Reconnect once to repair the installation.', {status: 503, headers: {'Content-Type': 'text/plain'}});
  }
 })());
});
`;
await writeFile('dist/sw.js',sw); await writeFile('dist/build-info.json',JSON.stringify({game:pkg.name,version,assets:urls.length}));
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
