import { createServer } from 'node:http';
import { cp, mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { finalizeGame } from '../../../../tools/arcade-build.mjs';

export async function serveArcade(shaped = false) {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache', 'assembled-'));
  const scope = '/games/saffron-shift/',
    dest = join(dir, scope);
  await cp('dist', dest, { recursive: true });
  const files = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((name) =>
      readFile('../../arcade/' + name, 'utf8'),
    ),
  );
  await finalizeGame(dest, { slug: '28-saffron-shift' }, ...files);
  const csp = (await readFile('public/_headers', 'utf8'))
    .split('Content-Security-Policy: ')[1]
    .split('\n')[0];
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.m4a': 'audio/mp4',
  };
  let bytes = 0;
  let nextChunk = 0;
  const delay = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://localhost').pathname;
    if (!path.startsWith(scope)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const file = join(dest, path.slice(scope.length) || 'index.html');
      const data = await readFile(file);
      res.setHeader('Content-Security-Policy', csp);
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.writeHead(200);
      if (!shaped) {
        res.end(data);
        bytes += data.length;
      } else {
        // One origin-wide 10 Mb/s link, including service-worker traffic.
        await delay(100);
        for (let offset = 0; offset < data.length; offset += 16384) {
          const part = data.subarray(offset, offset + 16384);
          const at = Math.max(nextChunk, performance.now());
          nextChunk = at + part.length / 1250;
          await delay(Math.max(0, nextChunk - performance.now()));
          if (res.destroyed) return;
          res.write(part);
          bytes += part.length;
        }
        res.end();
      }
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const port = (server.address() as { port: number }).port;
  return {
    url: 'http://127.0.0.1:' + port + scope,
    bytes: () => bytes,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((done) => server.close(() => done()));
      await rm(dir, { recursive: true, force: true });
    },
  };
}
