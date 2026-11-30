import { verifyReplay } from '../../src/replay';
type KV = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl: number }): Promise<void>;
  list(options: { prefix: string; limit: number }): Promise<{ keys: { name: string }[] }>;
};
type Context = { request: Request; env: { LEADERBOARD?: KV } };
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
const date = (s: string) =>
  /^\d{8}$/.test(s) &&
  Number.isFinite(Date.parse(s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8)));
export async function onRequest({ request, env }: Context) {
  if (!env.LEADERBOARD)
    return reply(
      {
        error:
          'The online scorebook is not configured on this host. Local daily records still work.',
      },
      503,
    );
  const url = new URL(request.url),
    seed = url.searchParams.get('day') ?? new Date().toISOString().slice(0, 10).replaceAll('-', '');
  if (!date(seed)) return reply({ error: 'Invalid daily date.' }, 400);
  if (request.method === 'GET') {
    const keys = await env.LEADERBOARD.list({ prefix: `day:${seed}:`, limit: 100 });
    const rows = await Promise.all(
      keys.keys.map(async (k) => {
        const v = await env.LEADERBOARD!.get(k.name);
        return v ? JSON.parse(v) : null;
      }),
    );
    return reply({ day: seed, rows: rows.filter(Boolean) });
  }
  if (request.method !== 'POST') return reply({ error: 'Use GET or POST.' }, 405);
  if (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin)
    return reply({ error: 'Use this game’s scorebook.' }, 403);
  if (Number(request.headers.get('Content-Length') ?? 0) > 180000)
    return reply({ error: 'Replay too large.' }, 413);
  const body = await request.text();
  if (body.length > 180000) return reply({ error: 'Replay too large.' }, 413);
  let data: { name?: unknown; replay?: unknown };
  try {
    data = JSON.parse(body);
  } catch {
    return reply({ error: 'Invalid replay.' }, 400);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data))
    return reply({ error: 'Invalid replay.' }, 400);
  const result = verifyReplay(data.replay);
  if (!result || String(result.seed) !== seed)
    return reply({ error: 'The replay did not produce a legal daily victory.' }, 422);
  const name =
    typeof data.name === 'string'
      ? data.name
          .replace(/[^a-zA-Z0-9 _-]/g, '')
          .trim()
          .slice(0, 20)
      : '';
  if (!name) return reply({ error: 'Choose a name of 1–20 letters or numbers.' }, 400);
  const hash = Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(data.replay))),
    ),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('');
  const row = { name, ...result };
  await env.LEADERBOARD.put(
    `day:${seed}:${String(9999999 - result.score).padStart(8, '0')}:${hash}`,
    JSON.stringify(row),
    { expirationTtl: 2592000 },
  );
  return reply({ accepted: true, row });
}
