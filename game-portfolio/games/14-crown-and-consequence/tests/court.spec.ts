import { test, expect, type Page } from '@playwright/test';
import { readFile, mkdir, cp, mkdtemp, rm, readdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { createServer } from 'node:http';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { CARDS, CHARACTERS, ENDINGS, TRAITS } from '../src/content';
import type { Reign } from '../src/rules';
import original from './fixtures/original-dynasty.json' with { type: 'json' };

const key = 'crown-and-consequence-save';
const state = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).run as Reign, key);

test('all revealed content binds to a portrait, a chapter and its own seal', async () => {
  const sprite = await readFile('public/court/ledger.svg', 'utf8');
  const plates = await readdir('src/plates');
  expect(plates.sort()).toEqual(CHARACTERS.map((c) => c.id + '.svg').sort());
  expect(CARDS).toHaveLength(120);
  for (const card of CARDS) {
    expect(plates).toContain(card.character + '.svg');
    if (card.conditional) expect(sprite).toContain(`id="variant-${card.id}"`);
    if (card.left.delay || card.right.delay) expect(sprite).toContain(`id="${card.id}"`);
  }
  for (const record of [...TRAITS, ...ENDINGS]) expect(sprite).toContain(`id="${record.id}"`);
});

async function arcadeFixture() {
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp(resolve('.cache/assembled-'));
  const scope = join(dir, 'games/crown-and-consequence');
  await cp('dist', scope, { recursive: true });
  const [worker, nav, updates, headers] = await Promise.all(
    [
      '../../arcade/game-service-worker.js',
      '../../arcade/game-navigation.js',
      '../../arcade/public/updates.js',
      'public/_headers',
    ].map((p) => readFile(p, 'utf8')),
  );
  await finalizeGame(scope, { slug: '14-crown-and-consequence' }, worker, nav, updates);
  const csp = headers.split('Content-Security-Policy: ')[1].split('\n')[0];
  const mime: Record<string, string> = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.ogg': 'audio/ogg',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain',
  };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, 'http://local').pathname;
    const dest = resolve(dir, '.' + path + (path.endsWith('/') ? 'index.html' : ''));
    if (!dest.startsWith(scope + '/')) {
      res.writeHead(404).end();
      return;
    }
    try {
      const file = await readFile(dest);
      res
        .writeHead(200, {
          'Content-Type': mime[extname(dest)] ?? 'application/octet-stream',
          'Content-Security-Policy': csp,
          'X-Content-Type-Options': 'nosniff',
        })
        .end(file);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const port = server.address();
  if (!port || typeof port === 'string') throw Error('Missing local port');
  return {
    url: `http://127.0.0.1:${port.port}/games/crown-and-consequence/`,
    close: async () => {
      await new Promise<void>((ok) => {
        server.close(() => ok());
        server.closeAllConnections();
      });
      await rm(dir, { recursive: true, force: true });
    },
  };
}

test('the installed compact court restores a pre-remaster promise, fall and successor under CSP', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  const fixture = await arcadeFixture();
  const violations: string[] = [];
  await page.exposeFunction('recordCspFailure', (directive: string) => violations.push(directive));
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { recordCspFailure: (s: string) => void }).recordCspFailure(
        e.violatedDirective,
      ),
    ),
  );
  try {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(fixture.url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.evaluate(
      ({ save, key }) => {
        localStorage.setItem(key, JSON.stringify(save));
        localStorage.setItem(
          'crown-and-consequence-audio',
          JSON.stringify({ music: false, sfx: false, reducedMotion: true }),
        );
      },
      { save: original.save, key },
    );
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await page.getByTestId('continue').click();
    const offlineMedia = await page.evaluate(async () => {
      const file = await fetch('./sound/wax-0.ogg');
      const decoder = new OfflineAudioContext(1, 1, 48000);
      return (await decoder.decodeAudioData(await file.arrayBuffer())).numberOfChannels;
    });
    expect(offlineMedia).toBe(1);
    expect(await state(page)).toEqual(original.save.run);
    const q = original.save.run.queue[0];
    expect(q.delta).toEqual([0, -5, 0, -3]);
    const seal = page.getByRole('button', { name: '1 pending for People' });
    await seal.click();
    await expect(page.locator('.due-pop')).toContainText(q.text);
    await page.locator('.due-pop button').click();
    const rects = await page.locator('.pillar,[data-choice]').evaluateAll((nodes) =>
      nodes.map((el) => {
        const r = el.getBoundingClientRect();
        return [r.left, r.right, r.top, r.bottom, r.height];
      }),
    );
    expect(rects).toHaveLength(6);
    for (const [left, right, top, bottom] of rects) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(320);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(bottom).toBeLessThanOrEqual(568);
    }
    for (const rect of rects.slice(-2)) expect(rect[4]).toBeGreaterThanOrEqual(48);
    expect(await page.locator('.bust').evaluate((e) => getComputedStyle(e).animationName)).toBe(
      'none',
    );
    await page.keyboard.press('Escape');
    await page.getByTestId('resume').click();
    let r = await state(page);
    for (let i = 0; r.status === 'court' && i < 30; i++) {
      await page.keyboard.press('ArrowRight');
      r = await state(page);
    }
    expect(r).toEqual(original.fall);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.screenshot({ path: `evidence/${info.project.name}-compact-fall.png` });
    await page.getByTestId('advance').click();
    expect(await state(page)).toEqual(original.successor);
    await expect(page.locator('.portrait')).toBeVisible();
    expect(violations).toEqual([]);
  } finally {
    await context.setOffline(false);
    await fixture.close();
  }
});

test('both audio families, all 36 Foley records and all six courts decode locally', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto('/');
  const files = (await readdir('public/sound')).filter((s) => s.endsWith('.ogg'));
  expect(files).toHaveLength(48);
  const records = await page.evaluate(async (names) => {
    const decoder = new OfflineAudioContext(1, 1, 48000);
    const records = [];
    for (const name of names) {
      const response = await fetch('./sound/' + name);
      const data = await decoder.decodeAudioData(await response.arrayBuffer());
      records.push({ name, channels: data.numberOfChannels, time: data.duration });
    }
    for (let i = 0; i < 6; i++) {
      const image = new Image();
      image.src = './court/court-' + i + '.webp';
      await image.decode();
      if (image.naturalWidth !== 1920 || image.naturalHeight !== 1080)
        throw Error('Court dimension mismatch');
    }
    return records;
  }, files);
  for (const entry of records) {
    expect(entry.channels).toBe(1);
    if (entry.name.startsWith('theme')) expect(entry.time).toBeCloseTo(50, 1);
    else if (entry.name.startsWith('room')) expect(entry.time).toBeCloseTo(45, 1);
    else expect(entry.time).toBeGreaterThan(0.1);
  }
});

test('daily, endless and an unlocked era revisit retain their entry and reload semantics', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Today’s throne' }).click();
  await page.locator('[data-choice=left]').click();
  const daily = await state(page);
  expect(daily.mode).toBe('daily');
  expect(daily.choices).toBe(1);
  await page.reload();
  await page.getByTestId('continue').click();
  expect(await state(page)).toEqual(daily);
  await page.reload();
  await page.getByRole('button', { name: 'Unending dynasty' }).click();
  expect((await state(page)).mode).toBe('endless');
  await page.reload();
  await page.getByRole('button', { name: /The royal chronicle/ }).click();
  await page.getByRole('button', { name: /1\. First Reign/ }).click();
  expect((await state(page)).era).toBe(0);
});
