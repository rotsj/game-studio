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
      const cache = await caches.open(CACHE);
      // Validate before activating: a partial deployment must not replace a working game.
      let index = 0;
      async function installBatch() {
        while (index < ASSETS.length) {
          const path = ASSETS[index++];
          const request = new Request(scopedURL(path), { cache: 'reload' });
          const response = await fetch(request);
          if (!(await intact(response, path))) throw new Error('Incomplete game update');
          await cache.put(request, response);
        }
      }
      await Promise.all(Array.from({ length: 4 }, installBatch));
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
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit && (await intact(hit, path)))
        return request.mode === 'navigate' ? shellResponse(hit) : hit;
      if (hit) await cache.delete(request, { ignoreSearch: true });
      try {
        const response = await fetch(request);
        if (path && (await intact(response, path))) await cache.put(request, response.clone());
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
