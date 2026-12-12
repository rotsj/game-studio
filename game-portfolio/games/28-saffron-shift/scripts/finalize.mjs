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
  .filter((p) => !p.endsWith('/sw.js') && !p.endsWith('/_headers'))
  .sort();
const hash = createHash('sha256').update('navigation-response-v2'),
  integrity = {};
for (const p of files) {
  const data = await readFile(p);
  hash.update(data);
  integrity['./' + p.slice(5)] = createHash('sha256').update(data).digest('hex');
}
const version = hash.update('verified-bistro-install-v1').digest('hex').slice(0, 16);
const info = JSON.stringify({ game: pkg.name, version, assets: files.length + 1 });
await writeFile('dist/build-info.json', info);
integrity['./build-info.json'] = createHash('sha256').update(info).digest('hex');
const urls = Object.keys(integrity);
const prefix = pkg.name + '-';
const sw = `const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};
async function intact(response,url){const path=ASSETS.find(path=>new URL(path,self.registration.scope).pathname===new URL(url).pathname);if(!path)return false;const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===INTEGRITY[path];}
async function install(){
 const cache=await caches.open(CACHE);
 const queue=[...ASSETS];
 async function copy(){while(queue.length){
   const url=new URL(queue.shift(),self.registration.scope);
   const response=await fetch(new Request(url,{cache:'reload'}));
   if(!response.ok || !await intact(response,url))throw Error('Incomplete offline installation');
   await cache.put(url,response);
 }}
 const results=await Promise.allSettled([copy(),copy()]);
 if(results.some(r=>r.status==='rejected')){await caches.delete(CACHE);throw Error('Incomplete offline installation');}
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!event.request.url.startsWith(self.registration.scope))return;
 if(event.request.mode!=='navigate'&&!ASSETS.some(p=>new URL(p,self.registration.scope).pathname===new URL(event.request.url).pathname))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE); const hit=await cache.match(event.request,{ignoreSearch:true}); if(hit&&await intact(hit,event.request.url))return event.request.mode==='navigate'?new Response(hit.body,{status:hit.status,statusText:hit.statusText,headers:hit.headers}):hit; if(hit)await cache.delete(event.request,{ignoreSearch:true});
  try { const response=await fetch(event.request); if(response.ok && await intact(response,event.request.url))await cache.put(event.request,response.clone()); return response; }
  catch { if(event.request.mode==='navigate'){const shell=await cache.match(new URL('./index.html',self.registration.scope)); if(shell&&await intact(shell,new URL('./index.html',self.registration.scope)))return new Response(shell.body,{status:shell.status,statusText:shell.statusText,headers:shell.headers});} return new Response('Offline asset unavailable. Reconnect once to repair the installation.',{status:503,headers:{'Content-Type':'text/plain'}}); }
 })());
});
`;
await writeFile('dist/sw.js', sw);
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
