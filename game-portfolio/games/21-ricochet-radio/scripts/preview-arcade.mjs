import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

const port = Number(process.argv[2] ?? 5331);
const slug = '21-ricochet-radio',
  scope = '/games/ricochet-radio/';
await mkdir('.cache', { recursive: true });
const root = await mkdtemp(resolve('.cache/arcade-')),
  dest = join(root, scope);
await cp('dist', dest, { recursive: true });
const arc = resolve('../../arcade'),
  [worker, nav, updates] = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map((file) =>
      readFile(join(arc, file), 'utf8'),
    ),
  );
const version = await finalizeGame(dest, { slug }, worker, nav, updates);
await writeFile(
  join(root, 'site-build.json'),
  JSON.stringify({ version: version.version, games: [version] }),
);
const policy = (await readFile('public/_headers', 'utf8')).match(
  /Content-Security-Policy: (.+)/,
)[1];
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.m4a': 'audio/mp4',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
// Timed body bytes include service-worker requests and duplicate fetches.
const transfers = [];
const constrained = process.env.RADIO_LINK_PROFILE === 'mobile';
const downloads = new Set();
if (constrained) {
  let last = performance.now();
  setInterval(() => {
    const now = performance.now(),
      elapsed = Math.min(25, now - last);
    last = now;
    const active = [...downloads].filter((d) => now >= d.ready);
    if (!active.length) return;
    const quota = Math.max(1, Math.floor((elapsed * 1250) / active.length));
    for (const d of active) {
      const size = Math.min(quota, d.data.length - d.offset);
      d.res.write(d.data.subarray(d.offset, d.offset + size));
      d.offset += size;
      d.record.chunks.push([Date.now(), size]);
      if (d.offset === d.data.length) {
        downloads.delete(d);
        d.res.end();
      }
    }
  }, 10).unref();
}
createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/__measure') return res.end(JSON.stringify(transfers));
  if (path === '/') return res.writeHead(302, { Location: scope }).end();
  const file = join(root, path.endsWith('/') ? path + 'index.html' : path);
  try {
    if (!file.startsWith(root + '/')) throw Error('outside scope');
    const data = await readFile(file);
    const record = { path, bytes: data.length, started: Date.now(), completed: 0, chunks: [] };
    transfers.push(record);
    res.once('finish', () => {
      record.completed = Date.now();
    });
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'text/plain',
      'Content-Security-Policy': policy,
      'X-Content-Type-Options': 'nosniff',
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
    });
    if (constrained) {
      const d = { res, data, record, offset: 0, ready: performance.now() + 100 };
      downloads.add(d);
      res.once('close', () => downloads.delete(d));
    } else res.end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log('Arcade fixture on', port));
