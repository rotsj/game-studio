// Reproduce a cold shaped launch under the real arcade assembler and game CSP.
// The single origin-wide queue includes service worker downloads and duplicate loads.
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { chromium } from 'playwright';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

const scope = '/games/velvet-vault/';
await mkdir('.cache', { recursive: true });
const dir = await mkdtemp(resolve('.cache/shaped-'));
const dest = resolve(dir, '.' + scope);
await cp('dist', dest, { recursive: true });
const components = await Promise.all(
  ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map(
    (p) => readFile(join('../../arcade', p), 'utf8'),
  ),
);
await finalizeGame(dest, { slug: '25-velvet-vault' }, ...components);
const csp = (await readFile('public/_headers', 'utf8')).match(
  /Content-Security-Policy: ([^\n]+)/,
)[1];
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.m4a': 'audio/mp4',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};
let sent = 0,
  requests = 0;
const pending = [];
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://local').pathname;
  if (path === '/site-build.json') {
    res.setHeader('Content-Type', 'application/json');
    res.end('{}');
    return;
  }
  if (!path.startsWith(scope)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const file = join(dir, path.endsWith('/') ? path + 'index.html' : path),
      bytes = await readFile(file);
    res.setHeader(
      'Content-Type',
      mime[extname(file)] ?? 'application/octet-stream',
    );
    res.setHeader('Content-Security-Policy', csp);
    res.setHeader('Content-Length', bytes.length);
    requests++;
    setTimeout(() => pending.push({ res, bytes, offset: 0 }), 100);
  } catch {
    res.writeHead(404).end();
  }
});
const timer = setInterval(() => {
  let budget = 12500;
  while (budget && pending.length) {
    const job = pending.shift();
    if (job.res.destroyed) continue;
    const n = Math.min(4096, budget, job.bytes.length - job.offset);
    job.res.write(job.bytes.subarray(job.offset, job.offset + n));
    sent += n;
    budget -= n;
    job.offset += n;
    if (job.offset === job.bytes.length) job.res.end();
    else pending.push(job);
  }
}, 10);
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const t = Date.now(),
    point = () => ({ ms: Date.now() - t, bodyBytes: sent, requests });
  await page.goto('http://127.0.0.1:' + server.address().port + scope, {
    waitUntil: 'domcontentloaded',
  });
  await page.locator('[data-action=start]').waitFor();
  const usable = point();
  await page.locator('[data-action=start]').tap();
  await page.locator('[data-lock="0"]').tap();
  const action = point();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const ready = point();
  await context.setOffline(true);
  const warm = Date.now();
  await page.reload();
  await page.locator('[data-action=continue]').tap();
  await page.locator('[data-lock="0"]').tap();
  const report = { usable, action, ready, offlineActionMs: Date.now() - warm };
  await mkdir('screenshots/remaster', { recursive: true });
  await writeFile(
    'screenshots/remaster/shaped-chromium.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  console.log(report);
} finally {
  await browser.close();
  clearInterval(timer);
  server.closeAllConnections();
  await new Promise((ok) => server.close(ok));
}
