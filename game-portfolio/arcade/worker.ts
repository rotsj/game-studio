import { onRequest } from '../games/20-dreadkeep/functions/api/leaderboard';

type Environment = Parameters<typeof onRequest>[0]['env'] & {
  ASSETS: { fetch(request: Request): Promise<Response> };
};

export default {
  async fetch(request: Request, env: Environment): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === '/games/dreadkeep/api/leaderboard') {
      try {
        return await onRequest({ request, env });
      } catch {
        return Response.json(
          {
            error:
              'The online scorebook is temporarily unavailable. Local daily records still work.',
          },
          {
            status: 503,
            headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
          },
        );
      }
    }
    if (path.startsWith('/games/dreadkeep/api/')) {
      return Response.json({ error: 'Unknown scorebook endpoint.' }, { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};
