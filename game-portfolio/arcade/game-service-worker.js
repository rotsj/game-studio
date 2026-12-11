/* BUILD_CONSTANTS */
const scopedURL = (path) => new URL(path, self.registration.scope).href;
const paths = new Map(ASSETS.map((path) => [new URL(scopedURL(path)).pathname, path]));
const shellResponse = (response) =>
  new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
async function intact(response, path) {
  if (!response?.ok || !INTEGRITY[path]) return false;
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return (
    Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') ===
    INTEGRITY[path]
  );
}
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const alreadyCached = await caches.has(CACHE);
      const cache = await caches.open(CACHE);
      async function store(path) {
        const url = scopedURL(path);
        const response = await fetch(new Request(url, { cache: 'reload' }));
        if (!(await intact(response, path))) throw new Error('Incomplete game update');
        await cache.put(url, response);
      }
      // Bound concurrent downloads and decoded response bodies for large offline packs.
      const batchSize = 4;
      try {
        for (let i = 0; i < ASSETS.length; i += batchSize) {
          const batch = await Promise.allSettled(ASSETS.slice(i, i + batchSize).map(store));
          const failure = batch.find((result) => result.status === 'rejected');
          if (failure) throw failure.reason;
        }
      } catch (error) {
        if (!alreadyCached) await caches.delete(CACHE);
        throw error;
      }
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((key) => key.startsWith(PREFIX) && key !== CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url),
    scope = new URL(self.registration.scope);
  if (
    request.method !== 'GET' ||
    url.origin !== scope.origin ||
    !url.pathname.startsWith(scope.pathname)
  )
    return;
  // APIs always use the network; neither scores nor failures become offline assets.
  if (url.pathname.startsWith(scope.pathname + 'api/')) return;
  const path = paths.get(url.pathname);
  if (!path && request.mode !== 'navigate') return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      // Use the installer’s key for immutable manifest assets, including module requests
      // whose Origin or Accept headers differ from the original precache request.
      const key = path && scopedURL(path);
      const hit = key && (await cache.match(key));
      if (hit && (await intact(hit, path)))
        return request.mode === 'navigate' ? shellResponse(hit) : hit;
      if (hit) await cache.delete(key);
      try {
        const response = await fetch(request);
        if (key && (await intact(response, path))) await cache.put(key, response.clone());
        return response;
      } catch {
        if (request.mode === 'navigate') {
          const shell = await cache.match(scopedURL('./index.html'));
          if (await intact(shell, './index.html')) return shellResponse(shell);
        }
        return new Response('Reconnect once to repair the offline game.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
    })(),
  );
});
