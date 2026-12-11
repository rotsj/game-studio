import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
export async function assemble() {
  await fs.mkdir('.cache', { recursive: true });
  const temp = await fs.mkdtemp(path.resolve('.cache/scoped-'));
  const scope = path.join(temp, 'games/brine-and-brass');
  await fs.cp(process.env.BRINE_BUILD ?? 'dist', scope, { recursive: true });
  const shared = (file) => fs.readFile(path.join('../../arcade', file), 'utf8');
  await finalizeGame(
    scope,
    { slug: '22-brine-and-brass' },
    await shared('game-service-worker.js'),
    await shared('game-navigation.js'),
    await shared('public/updates.js'),
  );
  const csp = (await fs.readFile('public/_headers', 'utf8'))
    .split('Content-Security-Policy: ')[1]
    .split('\n')[0];
  const mime = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.m4a': 'audio/mp4',
    '.txt': 'text/plain',
  };
  let bytes = 0;
  const server = createServer(async (req, res) => {
    const dest = new URL(req.url, 'http://127.0.0.1').pathname;
    const file = path.resolve(temp, '.' + dest + (dest.endsWith('/') ? 'index.html' : ''));
    if (!file.startsWith(scope + '/')) return res.writeHead(404).end();
    try {
      const data = await fs.readFile(file);
      bytes += data.length;
      res
        .writeHead(200, {
          'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream',
          'Content-Security-Policy': csp,
        })
        .end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: 'http://127.0.0.1:' + server.address().port + '/games/brine-and-brass/',
    bytes: () => bytes,
    close: async () => {
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
      await fs.rm(temp, { recursive: true });
    },
  };
}
