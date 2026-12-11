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
  .filter(
    (p) => !p.endsWith('/sw.js') && !p.endsWith('/_headers') && !p.endsWith('/build-info.json'),
  )
  .sort();
const hash = createHash('sha256'),
  integrity = {};
for (const p of files) {
  const data = await readFile(p);
  hash.update(data);
  integrity['./' + p.slice(5)] = createHash('sha256').update(data).digest('hex');
}
const version = hash.digest('hex').slice(0, 16);
const urls = files.map((p) => './' + p.slice(5));
const info = JSON.stringify({ game: pkg.name, version, assets: urls.length + 1 });
await writeFile('dist/build-info.json', info);
urls.push('./build-info.json');
integrity['./build-info.json'] = createHash('sha256').update(info).digest('hex');
const prefix = pkg.name + '-';
const sw = `const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};
const hashes=new Map(ASSETS.map(path=>[new URL(path,self.registration.scope).pathname,INTEGRITY[path]]));
async function intact(response,url){const expected=hashes.get(new URL(url).pathname);if(!expected)return false;const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===expected;}
async function install(){
 const previous=await caches.has(CACHE);
 const cache=await caches.open(CACHE);
 try{
  // Downloads stay bounded while first input and the selected course load.
  let index=0, failed=false;
  async function next(){
   while(!failed && index<ASSETS.length){
    const path=ASSETS[index++], url=new URL(path,self.registration.scope).href;
    try{
     const response=await fetch(url,{cache:'reload'});
     if(!response.ok || !(await intact(response,url)))throw Error('Incomplete offline course');
     await cache.put(url,response);
    }catch(error){failed=true;throw error;}
   }
  }
  const results=await Promise.allSettled(Array.from({length:3},()=>next()));
  if(results.some(result=>result.status==='rejected'))throw Error('Incomplete offline course');
 }catch(error){if(!previous)await caches.delete(CACHE);throw error;}
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE); const hit=await cache.match(event.request,{ignoreSearch:true}); if(hit&&await intact(hit,event.request.url))return hit; if(hit)await cache.delete(event.request,{ignoreSearch:true});
  try { const response=await fetch(event.request); if(response.ok && await intact(response,event.request.url))await cache.put(event.request,response.clone()); return response; }
  catch { if(event.request.mode==='navigate'){const shell=await cache.match(new URL('./index.html',self.registration.scope)); if(shell)return shell;} return new Response('Offline asset unavailable. Reconnect once to repair the installation.',{status:503,headers:{'Content-Type':'text/plain'}}); }
 })());
});
`;
await writeFile('dist/sw.js', sw);
console.log(`${pkg.name}: offline cache ${version}, ${urls.length} assets`);
