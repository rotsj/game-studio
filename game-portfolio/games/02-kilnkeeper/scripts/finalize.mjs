import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const pkg = JSON.parse(await readFile('package.json', 'utf8'));
async function walk(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...(await walk(path)));
    else result.push(path);
  }
  return result;
}
const files = (await walk('dist'))
  .filter((path) => !['sw.js', '_headers', 'build-info.json'].includes(path.slice(5)))
  .sort();
const versionHash = createHash('sha256');
for (const path of files) {
  versionHash.update(path);
  versionHash.update(await readFile(path));
}
const version = versionHash.digest('hex').slice(0, 16);
await writeFile('dist/build-info.json', JSON.stringify({ game: pkg.name, version, assets: files.length + 1 }));
files.push('dist/build-info.json');
const integrity = {};
for (const path of files) {
  integrity['./' + path.slice(5)] = createHash('sha256').update(await readFile(path)).digest('hex');
}
const urls = Object.keys(integrity);
const prefix = pkg.name + '-';
const sw = `const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};
const scopedURL=path=>new URL(path,self.registration.scope).href;
const paths=new Map(ASSETS.map(path=>[new URL(scopedURL(path)).pathname,path]));
async function intact(response,path){if(!response?.ok||!INTEGRITY[path])return false;const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===INTEGRITY[path];}
// A bounded queue leaves connections for play and drains pending writes before rollback.
async function processAssets(operation) {
  const paths = ASSETS.values();
  let failure;
  async function consume() {
    for (const path of paths) {
      if (failure) return;
      try { await operation(path); }
      catch (error) { failure = error; return; }
    }
  }
  await Promise.all(Array.from({ length: 4 }, consume));
  if (failure) throw failure;
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const staging=CACHE+'-install-'+Math.random().toString(36).slice(2);
 const existed=(await caches.keys()).includes(CACHE);
 try{
  const staged=await caches.open(staging);
  await processAssets(async path=>{
   const request=new Request(scopedURL(path),{cache:'reload'});
   const response=await fetch(request);
   if(!await intact(response,path))throw new Error('Incomplete game update: '+path);
   await staged.put(request,response);
  });
  const cache=await caches.open(CACHE);
  await processAssets(async path=>{const request=new Request(scopedURL(path));await cache.put(request,await staged.match(request));});
 }catch(error){if(!existed)await caches.delete(CACHE);throw error;}
 finally{await caches.delete(staging);}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url),scope=new URL(self.registration.scope);
 if(request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 const path=paths.get(url.pathname);
 if(!path&&request.mode!=='navigate')return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const hit=path&&await cache.match(request,{ignoreSearch:true});
  if(hit&&await intact(hit,path))return hit;
  try{
   const response=await fetch(request);
   if(!path)return response;
   if(await intact(response,path)){await cache.put(request,response.clone());return response;}
  }catch{}
  if(request.mode==='navigate'){
   const shell=await cache.match(scopedURL('./index.html'));
   if(await intact(shell,'./index.html'))return new Response(shell.body,{status:shell.status,statusText:shell.statusText,headers:shell.headers});
  }
  return new Response('Offline asset unavailable. Reconnect once to repair the installation.',{status:503,headers:{'Content-Type':'text/plain'}});
 })());
});
`;
await writeFile('dist/sw.js', sw);
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
