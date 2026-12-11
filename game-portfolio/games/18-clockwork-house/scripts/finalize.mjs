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
  integrity['./' + p.slice(5)] = createHash('sha256')
    .update(data)
    .digest('hex');
}
const version = hash.digest('hex').slice(0, 16);
const urls = files.map((p) => './' + p.slice(5));
const prefix = pkg.name + '-';
const sw = `const PREFIX=${JSON.stringify(prefix)}, CACHE=PREFIX+${JSON.stringify(version)}, ASSETS=${JSON.stringify(urls)}, INTEGRITY=${JSON.stringify(integrity)};
const scope=new URL(self.registration.scope);
const paths=new Map(ASSETS.map(path=>[new URL(path,scope).pathname,path]));
async function intact(response,path){
  if(!response?.ok || !INTEGRITY[path]) return false;
  const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===INTEGRITY[path];
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  let next=0;
  async function fill(){
    while(next<ASSETS.length){
      const path=ASSETS[next++];
      const url=new URL(path,scope).href;
      const response=await fetch(new Request(url,{cache:'reload'}));
      if(!await intact(response,path))throw Error('Incomplete house installation');
      await cache.put(url,response);
    }
  }
  await Promise.all(Array.from({length:6},fill));
})()));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
  const path=paths.get(url.pathname);
  if(!path&&request.mode!=='navigate')return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cachedPath=path??'./index.html';
    const key=new URL(cachedPath,scope).href;
    const hit=await cache.match(key,{ignoreVary:true});
    if(hit&&await intact(hit,cachedPath)){
      return request.mode==='navigate'?new Response(hit.body,{status:hit.status,headers:hit.headers}):hit;
    }
    if(hit)await cache.delete(key,{ignoreVary:true});
    try{
      const response=await fetch(request);
      if(path&&await intact(response,path))await cache.put(key,response.clone());
      return response;
    }catch{
      return new Response('Reconnect once to repair the house installation.',{status:503,headers:{'Content-Type':'text/plain'}});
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
