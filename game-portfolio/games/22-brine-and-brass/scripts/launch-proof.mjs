import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import { chromium } from 'playwright';
import { assemble } from './scoped-server.mjs';
import { setTimeout as delay } from 'node:timers/promises';
const dest = 'evidence/remaster/final';
await fs.mkdir(dest, { recursive: true });
const source = await assemble();
const transfers = [];
let sent = 0;
const proxy = createServer(async (req, res) => {
  try {
    await delay(100);
    const file = await fetch(new URL(req.url, source.url)),
      data = Buffer.from(await file.arrayBuffer());
    if (res.destroyed) return;
    res.writeHead(file.status, {
      'Content-Type': file.headers.get('Content-Type'),
      'Content-Security-Policy': file.headers.get('Content-Security-Policy'),
    });
    transfers.push({ data, offset: 0, res });
  } catch {
    if (!res.destroyed) res.writeHead(503).end();
  }
});
// One 12,500-byte allowance every 10 ms across all page and worker responses.
const pump = setInterval(() => {
  let budget = 12500;
  while (transfers.length && budget > 0) {
    const t = transfers.shift();
    if (t.res.destroyed) continue;
    const count = Math.min(4096, budget, t.data.length - t.offset);
    t.res.write(t.data.subarray(t.offset, t.offset + count));
    t.offset += count;
    budget -= count;
    sent += count;
    if (t.offset < t.data.length) transfers.push(t);
    else t.res.end();
  }
}, 10);
await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + proxy.address().port + '/games/brine-and-brass/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio'],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const t = performance.now();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('new-game').waitFor();
  const menuMs = performance.now() - t,
    menuBytes = sent;
  await page.getByTestId('new-game').click();
  await page.getByTestId('game-board').press('ArrowRight');
  const firstMs = performance.now() - t,
    firstBytes = sent;
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const readyMs = performance.now() - t,
    readyBytes = sent;
  await page.getByTestId('pause').click();
  await page.context().setOffline(true);
  const warm = performance.now();
  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('game-board').press('ArrowLeft');
  await fs.writeFile(
    dest + '/launch.json',
    JSON.stringify(
      {
        profile: '10 Mb/s shared body budget, 100 ms request latency, uncompressed',
        menuMs,
        menuBytes,
        firstMs,
        firstBytes,
        readyMs,
        readyBytes,
        warmOfflineFirstMs: performance.now() - warm,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  clearInterval(pump);
  await new Promise((resolve) => {
    proxy.close(resolve);
    proxy.closeAllConnections();
  });
  await source.close();
}
