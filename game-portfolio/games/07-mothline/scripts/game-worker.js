/* BUILD_CONSTANTS */
const scoped = (path) => new URL(path, self.registration.scope).href;
const paths = new Map(ASSETS.map((path) => [new URL(scoped(path)).pathname, path]));
const integrity = (path) => {
  const digest = INTEGRITY[path].match(/../g).map((pair) => Number.parseInt(pair, 16));
  return 'sha256-' + btoa(String.fromCharCode(...digest));
};
self.addEventListener('install', (event) => {
  // The cache batch is atomic. Native Fetch SRI rejects a mismatched response
  // before the batch can replace the last complete, installed garden.
  const requests = ASSETS.map(
    (path) => new Request(scoped(path), { integrity: integrity(path), cache: 'reload' }),
  );
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key !== CACHE && key.startsWith(PREFIX)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
async function intact(response, path) {
  if (!response?.ok) return false;
  const bytes = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(bytes))) === integrity(path);
}
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  const path = paths.get(url.pathname) ?? (request.mode === 'navigate' ? './index.html' : null);
  if (!path) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE),
        key = scoped(path);
      if (request.mode === 'navigate') {
        // A visible navigation may check the network while a newer worker is
        // waiting. Only return a network shell if it matches this active build.
        const online = fetch(request)
          .then(async (response) => {
            if (!(await intact(response, path))) return null;
            return new Response(response.body, { headers: response.headers });
          })
          .catch(() => null);
        const cached = await cache.match(key);
        if (await intact(cached, path)) {
          const fresh = await Promise.race([
            online,
            new Promise((resolve) => setTimeout(() => resolve(null), 180)),
          ]);
          return fresh ?? new Response(cached.body, { headers: cached.headers });
        }
        const fresh = await online;
        if (fresh) {
          await cache.put(key, fresh.clone());
          return fresh;
        }
      }
      const cached = await cache.match(key);
      if (await intact(cached, path))
        return request.mode === 'navigate'
          ? new Response(cached.body, { headers: cached.headers })
          : cached;
      if (cached) await cache.delete(key);
      try {
        const response = await fetch(
          new Request(key, { integrity: integrity(path), cache: 'reload' }),
        );
        if (response.ok) await cache.put(key, response.clone());
        return request.mode === 'navigate'
          ? new Response(response.body, { headers: response.headers, status: response.status })
          : response;
      } catch {
        return new Response('Reconnect once to repair the offline garden.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
    })(),
  );
});
