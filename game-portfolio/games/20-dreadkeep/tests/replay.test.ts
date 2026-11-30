import { writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { createRun, freshCareer } from '../src/rules';
import { verifyReplay, dailyScore, type DailyReplay } from '../src/replay';
import { defend } from './policy';
import { onRequest } from '../functions/api/leaderboard';
const make = () => {
  const g = createRun(freshCareer(), 0, 'daily', 20261130),
    r: DailyReplay = { version: 1, seed: g.seed, ticks: 0, events: [] };
  defend(g, 900, 'balanced', (a) => r.events.push({ ...a, tick: Math.round(g.time * 10) }));
  r.ticks = Math.round(g.time * 10);
  writeFileSync('evidence/verified-daily-replay.json', JSON.stringify(r));
  expect(g.phase).toBe('won');
  return { r, g };
};
it('replays a legal recorded daily victory and derives the score server-side', () => {
  const { r, g } = make();
  expect(verifyReplay(r)?.score).toBe(dailyScore(g));
  const bad = structuredClone(r);
  bad.events[0] = { kind: 'place', id: 'nova', x: 3, floor: 0, tick: 0 };
  expect(verifyReplay(bad)).toBeNull();
  expect(
    verifyReplay({ ...r, events: [{ kind: 'place', id: 'constructor', floor: 0, x: 0, tick: 0 }] }),
  ).toBeNull();
  expect(verifyReplay({ ...r, ticks: 0 })).toBeNull();
  expect(verifyReplay({ ...r, events: [{ kind: 'release', tick: -1 }] })).toBeNull();
  expect(verifyReplay({ version: 1, seed: 20261130, ticks: 90000, events: [] })).toBeNull();
});
it('the online scorebook accepts only verified runs, deduplicates replays and returns ranked entries', async () => {
  const { r } = make(),
    store = new Map<string, string>(),
    kv = {
      get: async (k: string) => store.get(k) ?? null,
      put: async (k: string, v: string) => {
        store.set(k, v);
      },
      list: async ({ prefix, limit }: { prefix: string; limit: number }) => ({
        keys: [...store.keys()]
          .filter((k) => k.startsWith(prefix))
          .sort()
          .slice(0, limit)
          .map((name) => ({ name })),
      }),
    };
  const req = () =>
    new Request('https://keep.test/api/leaderboard?day=20261130', {
      method: 'POST',
      headers: { Origin: 'https://keep.test' },
      body: JSON.stringify({ name: 'Wicked Keeper', replay: r }),
    });
  expect((await onRequest({ request: req(), env: { LEADERBOARD: kv } })).status).toBe(200);
  await onRequest({ request: req(), env: { LEADERBOARD: kv } });
  expect(store.size).toBe(1);
  for (const body of ['null', '[]', '7']) {
    expect(
      (
        await onRequest({
          request: new Request('https://keep.test/api/leaderboard?day=20261130', {
            method: 'POST',
            body,
          }),
          env: { LEADERBOARD: kv },
        })
      ).status,
    ).toBe(400);
  }
  const result = (await (
    await onRequest({
      request: new Request('https://keep.test/api/leaderboard?day=20261130'),
      env: { LEADERBOARD: kv },
    })
  ).json()) as { rows: unknown[] };
  expect(result.rows).toHaveLength(1);
  expect(
    (await onRequest({ request: new Request('https://keep.test/api/leaderboard'), env: {} }))
      .status,
  ).toBe(503);
});
