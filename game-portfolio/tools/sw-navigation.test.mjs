import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
const games = JSON.parse(await readFile(new URL('../games.json', import.meta.url), 'utf8')).slice(
  10,
);
for (const game of games) {
  for (const corrupt of [false, true])
    test(`${game.slug}: ${corrupt ? 'rejects corrupt' : 'normalizes redirected'} offline navigation`, async () => {
      const base = 'https://example.test/';
      const directory = new URL(`../games/${game.slug}/dist/`, import.meta.url);
      const html = await readFile(new URL('index.html', directory), 'utf8');
      const listeners = {};
      const cache = {
        match: async (request) => {
          const url = String(request.url ?? request);
          if (url !== base + 'index.html') return undefined;
          const response = new Response(corrupt ? 'corrupted cache' : html, {
            headers: { 'Content-Type': 'text/html' },
          });
          Object.defineProperty(response, 'redirected', { value: true });
          Object.defineProperty(response, 'url', { value: base });
          return response;
        },
        delete: async () => true,
      };
      runInNewContext(await readFile(new URL('sw.js', directory), 'utf8'), {
        self: {
          registration: { scope: base },
          location: { origin: new URL(base).origin },
          addEventListener: (name, fn) => (listeners[name] = fn),
        },
        caches: { open: async () => cache },
        crypto: webcrypto,
        Response,
        URL,
        fetch: async () => {
          throw new Error('offline');
        },
      });
      let result;
      listeners.fetch({
        request: { method: 'GET', url: base, mode: 'navigate' },
        respondWith: (promise) => (result = promise),
      });
      const response = await result;
      assert.equal(response.status, corrupt ? 503 : 200);
      assert.equal(response.redirected, false);
      if (!corrupt) assert.equal(await response.text(), html);
    });
}
