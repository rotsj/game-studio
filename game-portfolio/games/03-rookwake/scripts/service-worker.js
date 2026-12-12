/* BUILD_CONSTANTS */
const scope = self.registration.scope;
const known = new Map(ASSETS.map((path) => [new URL(path, scope).pathname, path]));
// Each public scoped file has one expected content hash. Vary: Origin on a static
// host must not turn a verified precache entry into a miss for a module request.
const matchOptions = { ignoreSearch: true, ignoreVary: true };
async function intact(response, path) {
  if (!response?.ok || !path) return false;
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return (
    Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('') ===
    INTEGRITY[path]
  );
}
const shellResponse = (response) =>
  new Response(response.body, { headers: response.headers, status: response.status });
self.addEventListener('install', (event) => {
  const requests = ASSETS.map(
    (path) => new Request(new URL(path, scope), { cache: 'reload', integrity: PROOFS[path] }),
  );
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const path = known.get(new URL(request.url).pathname),
    navigate = request.mode === 'navigate';
  if (!path && !navigate) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (path) {
        const hit = await cache.match(request, matchOptions);
        if (await intact(hit, path)) return navigate ? shellResponse(hit) : hit;
        if (hit) await cache.delete(request, matchOptions);
      }
      try {
        const response = await fetch(request);
        if (!path) return response;
        if (await intact(response, path)) {
          await cache.put(request, response.clone());
          return response;
        }
      } catch {
        /* An installed chart can reopen from its verified shell. */
      }
      if (navigate) {
        const shell = await cache.match(new URL('./index.html', scope), matchOptions);
        if (await intact(shell, './index.html')) return shellResponse(shell);
      }
      return new Response('Reconnect once to repair the offline chart.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain' },
      });
    })(),
  );
});
