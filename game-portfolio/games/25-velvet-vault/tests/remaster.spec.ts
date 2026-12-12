import { test, expect, type Page } from '@playwright/test';
import { mkdir, cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import legacy from './fixtures/legacy-case.json' with { type: 'json' };
import { initial, assess, contracts, type Game } from '../src/rules';

type State = {
  game: Game;
  career: { secured: string[]; unlocked: string[]; contracts: number };
  selected: number;
};
const snap = (p: Page) =>
  p.evaluate(() =>
    (window as unknown as { __velvetVault: () => State }).__velvetVault(),
  );
const evidence = 'screenshots/remaster';
const scope = '/games/velvet-vault/';
let base: string;
let server: ReturnType<typeof createServer>;
let transferred = 0;
let requests: string[] = [];
test.beforeAll(async () => {
  await mkdir('.cache', { recursive: true });
  await mkdir(evidence, { recursive: true });
  const folder = await mkdtemp(resolve('.cache/scoped-'));
  const dest = resolve(folder, '.' + scope);
  await cp('dist', dest, { recursive: true });
  const builder = '../../tools/arcade-build.mjs';
  const { finalizeGame } = await import(pathToFileURL(resolve(builder)).href);
  const [worker, nav, updates] = await Promise.all(
    ['game-service-worker.js', 'game-navigation.js', 'public/updates.js'].map(
      (f) => readFile(join('../../arcade', f), 'utf8'),
    ),
  );
  await finalizeGame(dest, { slug: '25-velvet-vault' }, worker, nav, updates);
  const policy = (await readFile('public/_headers', 'utf8')).match(
    /Content-Security-Policy: ([^\n]+)/,
  )![1];
  const types: Record<string, string> = {
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.webp': 'image/webp',
    '.m4a': 'audio/mp4',
    '.webmanifest': 'application/manifest+json',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
  };
  server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url!, 'http://local').pathname;
      if (path === '/site-build.json') {
        res.setHeader('Content-Type', 'application/json');
        res.end('{}');
        return;
      }
      if (!path.startsWith(scope)) {
        res.writeHead(404).end();
        return;
      }
      const file = join(
        folder,
        path.endsWith('/') ? path + 'index.html' : path,
      );
      if (!file.startsWith(dest + '/')) {
        res.writeHead(404).end();
        return;
      }
      const bytes = await readFile(file);
      res.setHeader(
        'Content-Type',
        types[extname(file)] ?? 'application/octet-stream',
      );
      res.setHeader('Content-Security-Policy', policy);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Length', bytes.length);
      res.once('finish', () => {
        transferred += bytes.length;
        requests.push(path);
      });
      res.end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}${scope}`;
});
test.afterAll(async () => {
  await new Promise<void>((ok) => server.close(() => ok()));
});

test('old checkpoint, live die identity, canceled claim and seeded next outcome', async ({
  page,
}) => {
  await page.addInitScript((saved) => {
    for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
  }, legacy.stored);
  await page.goto('/');
  await page.locator('[data-action=continue]').click();
  const die = page.locator('[data-lock="0"]'),
    original = await die.elementHandle();
  await die.focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  expect(
    await die.evaluate(
      (n, original) => n === original && n === document.activeElement,
      original,
    ),
  ).toBe(true);
  const initialGame = (await snap(page)).game;
  const cash = page.locator('[data-action=cash]');
  await page.locator('[data-contract]').nth(2).click();
  await cash.dispatchEvent('pointerdown');
  await cash.dispatchEvent('pointercancel');
  await cash.dispatchEvent('click');
  expect((await snap(page)).game).toEqual(initialGame);
  await page.locator('[data-contract]').first().click();
  for (let i = 1; i < 5; i++) await page.locator(`[data-lock="${i}"]`).click();
  await expect(page.locator('[data-action=reroll]')).toBeDisabled();
  await expect(page.getByText('Release a die to roll')).toBeVisible();
  for (let i = 1; i < 5; i++) await page.locator(`[data-lock="${i}"]`).click();
  await page.locator('[data-action=reroll]').click();
  expect((await snap(page)).game.dice).toEqual(legacy.afterRoll.dice);
  await page.reload();
  await page.locator('[data-action=continue]').click();
  await page.locator('[data-action=reroll]').click();
  expect((await snap(page)).game).toEqual(legacy.afterRoll);
  expect((await snap(page)).game.rerolls).toBe(legacy.afterRoll.rerolls);
  await cash.click();
  const g = (await snap(page)).game;
  expect(g).toEqual(legacy.afterAttempt);
});

test('scoped cold launch, exact offline restart, late treasures, all AAC banks and cabinet', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  transferred = 0;
  requests = [];
  const violations: string[] = [];
  page.on('console', (m) => {
    if (
      /violates.*(policy|directive)|refused to.*content security/i.test(
        m.text(),
      )
    )
      violations.push(m.text());
  });
  const started = Date.now();
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-action=start]').waitFor();
  const menu = { ms: Date.now() - started, bytes: transferred };
  await page.locator('[data-action=start]').click();
  await page.locator('[data-lock="0"]').click();
  const action = { ms: Date.now() - started, bytes: transferred };
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const cache = await page.evaluate(async () => {
    const key = (await caches.keys()).find((k) => k.includes('velvet-vault'))!;
    const c = await caches.open(key),
      items = await c.keys();
    const sizes = await Promise.all(
      items.map(
        async (q) => (await (await c.match(q))!.arrayBuffer()).byteLength,
      ),
    );
    return {
      count: items.length,
      bytes: sizes.reduce((a, b) => a + b, 0),
      scoped: items.every((q) =>
        new URL(q.url).pathname.startsWith('/games/velvet-vault/'),
      ),
    };
  });
  expect(cache.scoped).toBe(true);
  const cold = {
    bytes: transferred,
    requests: requests.length,
    cache,
    menu,
    action,
  };
  expect(action.bytes).toBeLessThanOrEqual(2.6 * 1024 * 1024);
  const before = await snap(page);
  await context.setOffline(true);
  const warmStart = Date.now();
  await page.reload();
  await page.locator('[data-action=continue]').click();
  expect((await snap(page)).game).toEqual(before.game);
  const warmMs = Date.now() - warmStart;
  const decode = await page.evaluate(async () => {
    const ctx = new AudioContext(),
      result = [];
    for (const id of [
      'score-0',
      'score-1',
      'score-2',
      'projector',
      'mechanism',
    ]) {
      const decoded = await ctx.decodeAudioData(
        await (await fetch('./auction/' + id + '.m4a')).arrayBuffer(),
      );
      result.push({
        id,
        seconds: decoded.duration,
        channels: decoded.numberOfChannels,
      });
    }
    await ctx.close();
    return result;
  });
  expect(decode[2].seconds).toBeCloseTo(48, 0);
  expect(decode[3].seconds).toBeCloseTo(25, 0);
  const media = await page.evaluate(
    async (ids) => {
      for (const id of ids) {
        const im = new Image();
        im.src = './auction/' + id + '.webp';
        await im.decode();
        if (im.width !== 480) throw Error(id);
      }
      return ids.length;
    },
    contracts.map((c) => c.id),
  );
  expect(media).toBe(48);
  await page.locator('[data-nav=menu]').click();
  await page.locator('[data-nav=stats]').click();
  await expect(page.locator('.collection .thumb')).toHaveCount(48);
  expect(violations).toEqual([]);
  await writeFile(
    join(evidence, `scoped-${info.project.name}.json`),
    JSON.stringify({ cold, warmMs, decode, violations }, null, 2),
  );
});

test('two paid slots, repeat recovery, late district and failed claim at nine heat', async ({
  page,
  context,
}, info) => {
  test.setTimeout(70000);
  const staged = {
    ...initial(531, 'run', [], 4),
    stage: 7,
    heat: 9,
    score: 40,
    combo: 3,
    bestCombo: 3,
    attempts: 7,
    secured: ['gallery-1'],
  };
  const career = {
    v: 2,
    cases: 1,
    contracts: 7,
    cache: 40,
    wins: 0,
    bestCache: 40,
    dailyBest: 0,
    unlocked: ['velvetGlove'],
    equipped: [],
    secured: ['gallery-1'],
    history: [],
  };
  await page.goto(base);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.evaluate(
    ([g, c]) => {
      localStorage.setItem('velvet-vault-save-v2', JSON.stringify(g));
      localStorage.setItem('velvet-vault-career-v2', JSON.stringify(c));
    },
    [staged, career],
  );
  // A new page avoids the old pagehide writing over the staged primary save.
  const live = await context.newPage();
  await live.goto(base);
  await live.locator('[data-action=continue]').click();
  await live.locator('.tool-chip').first().click();
  await live.locator('[data-tool=velvetGlove]').click();
  await live.locator('[data-tool=wireCutter]').click();
  await expect(live.locator('[data-tool=luckyCharm]')).toContainText(
    'Slots full',
  );
  await live.getByRole('dialog').locator('[data-action=shop]').click();
  expect((await snap(live)).game.score).toBe(26);
  const a = assess((await snap(live)).game, 0);
  await live.locator('[data-action=cash]').click();
  const recovered = await snap(live);
  expect(recovered.game.score).toBe(26 + a.reward);
  expect(recovered.game.stage).toBe(8);
  expect(recovered.game.heat).toBe(8);
  expect(recovered.career.secured).toEqual(['gallery-1']);
  expect(recovered.career.contracts).toBe(8);
  await live.screenshot({
    path: join(evidence, `late-${info.project.name}.png`),
  });
  await context.setOffline(true);
  await live.reload();
  await live.locator('[data-action=continue]').click();
  expect((await snap(live)).game).toEqual(recovered.game);
  expect((await snap(live)).career).toEqual(recovered.career);
  // Set a legal late-state fixture with a missed target after the district transition.
  await live.locator('[data-nav=menu]').click();
  await live.evaluate((g) => {
    localStorage.removeItem('velvet-vault-kernel-v1');
    localStorage.setItem(
      'velvet-vault-save-v2',
      JSON.stringify({ ...g, heat: 9, dice: [1, 1, 1, 1, 1] }),
    );
  }, recovered.game);
  const finish = await context.newPage();
  await finish.goto(base);
  await finish.locator('[data-action=continue]').click();
  const state = await snap(finish),
    miss = assess(state.game, state.selected);
  await finish.locator('[data-action=cash]').click();
  expect((await snap(finish)).game.heat).toBe(9 + miss.heat);
  await expect(finish.getByRole('dialog')).toContainText('Case closed');
  await expect(
    finish.locator('.modal .heat-meter,.modal .small-worlds-menu-tools'),
  ).toHaveCount(0);
  await finish.screenshot({
    path: join(evidence, `closed-${info.project.name}.png`),
  });
});

test('short screen keeps both decisions reachable and reduced motion leaves roll faces still', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.locator('[data-action=start]').click();
  await page.locator('[data-lock="0"]').click();
  await page.locator('[data-action=reroll]').click();
  const controls = await page
    .locator('.die,.split-actions button')
    .evaluateAll((nodes) =>
      nodes.map((n) => n.getBoundingClientRect().toJSON()),
    );
  expect(
    controls.every((r) => r.bottom <= 568 && r.width >= 48 && r.height >= 44),
  ).toBe(true);
  expect(
    await page
      .locator('.tumble')
      .evaluateAll((nodes) =>
        nodes.every((n) => getComputedStyle(n).display === 'none'),
      ),
  ).toBe(true);
  await page.screenshot({ path: join(evidence, 'reduced-320.png') });
});

test('samples rendered frames over ordinary recasts and cabinet scrolling', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.locator('[data-action=start]').click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const measurement = await page.evaluate(async () => {
    const sample = async (action: (n: number) => void) => {
      const times: number[] = [];
      let prior = performance.now();
      for (let i = 0; i < 100; i++) {
        const t = await new Promise<number>((ok) => requestAnimationFrame(ok));
        if (i > 0) times.push(t - prior);
        prior = t;
        action(i);
      }
      times.sort((a, b) => a - b);
      return {
        median: times[49],
        p95: times[94],
        p99: times[98],
        max: times.at(-1),
      };
    };
    const rolling = await sample((n) => {
      if (n === 10 || n === 40 || n === 70)
        document
          .querySelector<HTMLButtonElement>('[data-action=reroll]')!
          .click();
    });
    const shelf = document.querySelector<HTMLElement>(
      '.side-cabinet .collection',
    )!;
    const scrolling = await sample((n) => {
      shelf.scrollTop = (n / 99) * (shelf.scrollHeight - shelf.clientHeight);
    });
    return { rolling, scrolling };
  });
  await writeFile(
    join(evidence, `frames-${info.project.name}.json`),
    JSON.stringify(measurement, null, 2),
  );
  expect((await snap(page)).game.rerolls).toBe(0);
});
