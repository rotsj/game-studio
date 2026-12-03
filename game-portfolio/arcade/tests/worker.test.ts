import { describe, expect, it } from 'vitest';
import worker from '../worker';

type Entry = { value: string; expirationTtl?: number };

function memoryKv(seed: Record<string, string> = {}) {
  const entries = new Map<string, Entry>(
    Object.entries(seed).map(([key, value]) => [key, { value }]),
  );
  let puts = 0;
  return {
    kv: {
      get: async (key: string) => entries.get(key)?.value ?? null,
      put: async (key: string, value: string, options?: { expirationTtl: number }) => {
        puts++;
        entries.set(key, { value, expirationTtl: options?.expirationTtl });
      },
      list: async ({ prefix, limit }: { prefix: string; limit: number }) => ({
        keys: [...entries.keys()]
          .filter((key) => key.startsWith(prefix))
          .sort()
          .slice(0, limit)
          .map((name) => ({ name })),
      }),
    },
    puts: () => puts,
  };
}

function assets() {
  const calls: string[] = [];
  return {
    calls,
    fetch: async (request: Request) => {
      calls.push(new URL(request.url).pathname);
      return new Response('asset response', { status: 404 });
    },
  };
}

describe('Small Worlds Worker', () => {
  it('routes Dreadkeep scorebook GETs through the existing validator and KV binding', async () => {
    const store = memoryKv({
      'day:20261202:09999999:seed': JSON.stringify({ name: 'Keeper', score: 99, kills: 4 }),
    });
    const staticAssets = assets();
    const response = await worker.fetch(
      new Request('https://arcade.test/games/dreadkeep/api/leaderboard?day=20261202'),
      { ASSETS: staticAssets, LEADERBOARD: store.kv },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      day: '20261202',
      rows: [{ name: 'Keeper', score: 99, kills: 4 }],
    });
    expect(staticAssets.calls).toEqual([]);
  });

  it('passes scorebook POSTs to replay validation and never writes an invalid replay', async () => {
    const store = memoryKv();
    const response = await worker.fetch(
      new Request('https://arcade.test/games/dreadkeep/api/leaderboard?day=20261202', {
        method: 'POST',
        headers: { Origin: 'https://arcade.test', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Keeper',
          replay: { version: 1, seed: 20261202, ticks: 0, events: [] },
        }),
      }),
      { ASSETS: assets(), LEADERBOARD: store.kv },
    );

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: 'The replay did not produce a legal daily victory.',
    });
    expect(store.puts()).toBe(0);
  });

  it('returns a useful 503 when the scorebook binding is unavailable', async () => {
    const response = await worker.fetch(
      new Request('https://arcade.test/games/dreadkeep/api/leaderboard'),
      { ASSETS: assets() },
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringContaining('not configured'),
    });
  });

  it('contains KV binding failures behind the same unavailable scorebook boundary', async () => {
    const response = await worker.fetch(
      new Request('https://arcade.test/games/dreadkeep/api/leaderboard'),
      {
        ASSETS: assets(),
        LEADERBOARD: {
          get: async () => null,
          put: async () => {},
          list: async () => {
            throw new Error('KV is unavailable');
          },
        },
      },
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'The online scorebook is temporarily unavailable. Local daily records still work.',
    });
  });

  it('does not expose unrecognised Dreadkeep API paths', async () => {
    const staticAssets = assets();
    const response = await worker.fetch(
      new Request('https://arcade.test/games/dreadkeep/api/admin'),
      { ASSETS: staticAssets, LEADERBOARD: memoryKv().kv },
    );

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: 'Unknown scorebook endpoint.' });
    expect(staticAssets.calls).toEqual([]);
  });

  it('falls through to ASSETS for normal and missing static paths', async () => {
    const staticAssets = assets();
    const response = await worker.fetch(
      new Request('https://arcade.test/games/tideglass/missing-asset.js'),
      { ASSETS: staticAssets, LEADERBOARD: memoryKv().kv },
    );

    expect(response.status).toBe(404);
    await expect(response.text()).resolves.toBe('asset response');
    expect(staticAssets.calls).toEqual(['/games/tideglass/missing-asset.js']);
  });
});
