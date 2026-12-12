import { createServer } from 'node:http';
import { readFile, writeFile, cp, mkdir, mkdtemp } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { finalizeGame } from '../../../../tools/arcade-build.mjs';

export async function openScope(mobileLink = false) {
  await mkdir('.cache', { recursive: true });
  const root = await mkdtemp(resolve('.cache/links-scope-')),
    scope = '/games/switchback-links/',
    out = join(root, scope);
  await cp('dist', out, { recursive: true });
  const base = resolve('../../arcade');
  const parts = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((f) =>
      readFile(join(base, f), 'utf8'),
    ),
  );
  const result = await finalizeGame(out, { slug: '24-switchback-links' }, ...parts);
  await writeFile(
    join(root, 'site-build.json'),
    JSON.stringify({ version: result.version, games: [result] }),
  );
  const policy = (await readFile('public/_headers', 'utf8')).match(
    /Content-Security-Policy: (.+)/,
  )[1];
  const mime = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.m4a': 'audio/mp4',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.txt': 'text/plain',
  };
  const transfers = [];
  const pending = new Set();
  // Share the 10 Mb/s pipe between the page and every installing-worker request.
  const timer = mobileLink
    ? setInterval(() => {
        const list = [...pending].filter((d) => performance.now() >= d.ready);
        const share = Math.max(1, Math.floor((1250000 * 0.02) / list.length));
        for (const d of list) {
          const end = Math.min(d.body.length, d.offset + share);
          d.res.write(d.body.subarray(d.offset, end));
          transfers.push({ file: d.pathname, bytes: end - d.offset, at: Date.now() });
          d.offset = end;
          if (end === d.body.length) {
            pending.delete(d);
            d.res.end();
          }
        }
      }, 20)
    : undefined;
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://local').pathname;
    try {
      const f = join(root, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
      if (!f.startsWith(root + '/')) throw Error();
      const body = await readFile(f);
      res.writeHead(200, {
        'Content-Type': mime[extname(f)] ?? 'application/octet-stream',
        'Content-Security-Policy': policy,
        'Cache-Control': 'no-cache',
      });
      if (!mobileLink)
        res.on('finish', () =>
          transfers.push({ file: pathname, bytes: body.byteLength, at: Date.now() }),
        );
      if (mobileLink) {
        const d = { res, body, pathname, offset: 0, ready: performance.now() + 100 };
        pending.add(d);
        res.on('close', () => pending.delete(d));
      } else res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return {
    root,
    out,
    scope,
    url: 'http://127.0.0.1:' + server.address().port + scope,
    transfers,
    close: () => {
      clearInterval(timer);
      server.close();
    },
  };
}
