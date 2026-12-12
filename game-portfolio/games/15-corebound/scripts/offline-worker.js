/* PREFIX, CACHE, and INTEGRITY are supplied by finalize.mjs. */
const urls = new Map(
  Object.keys(INTEGRITY).map((path) => [new URL(path, self.registration.scope).href, path]),
);
async function intact(response, path) {
  if (!response?.ok || !INTEGRITY[path]) return false;
  const bytes = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return (
    Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('') ===
    INTEGRITY[path]
  );
}
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // Fetch verifies each content digest in native code. Cache.addAll commits
      // the complete set atomically, including when a revision is interrupted.
      const requests = [...urls].map(([url, path]) => {
        const digest = INTEGRITY[path].match(/../g).map((pair) => parseInt(pair, 16));
        return new Request(url, {
          cache: 'reload',
          integrity: 'sha256-' + btoa(String.fromCharCode(...digest)),
        });
      });
      try {
        await cache.addAll(requests);
      } catch (error) {
        await caches.delete(CACHE);
        throw error;
      }
    })(),
  ),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  url.search = '';
  const navigation = request.mode === 'navigate';
  const key = navigation ? new URL('./index.html', self.registration.scope).href : url.href;
  const path = urls.get(key);
  if (!path) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE),
        hit = await cache.match(key, { ignoreVary: true });
      if (await intact(hit, path))
        return navigation ? new Response(hit.body, { headers: hit.headers }) : hit;
      try {
        const response = await fetch(key, { cache: 'reload' });
        if (await intact(response, path)) {
          await cache.put(key, response.clone());
          return response;
        }
      } catch {
        /* Return a recoverable offline status. */
      }
      return new Response('Reconnect to repair this Corebound installation.', { status: 503 });
    })(),
  );
});
