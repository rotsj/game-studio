import { test, expect } from './browser';
import { createGarden, follow, liftGarden, medal, releaseSeed, turnGarden } from '../src/game';
import { solveVisible } from './solver';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';

async function assembledGarden() {
  await mkdir('.cache', { recursive: true });
  const directory = await mkdtemp(resolve('.cache/arcade-'));
  const scope = join(directory, 'games/foldgarden');
  await cp(process.env.FOLDGARDEN_DIST ?? 'dist', scope, { recursive: true });
  const [template, navigation, updates, headers] = await Promise.all(
    [
      '../../arcade/game-service-worker.js',
      '../../arcade/game-navigation.js',
      '../../arcade/public/updates.js',
      'public/_headers',
    ].map((p) => readFile(p, 'utf8')),
  );
  await finalizeGame(scope, { slug: '10-foldgarden' }, template, navigation, updates);
  const csp = headers.split('Content-Security-Policy: ')[1].split('\n')[0];
  const mime: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.glb': 'model/gltf-binary',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
    '.ogg': 'audio/ogg',
    '.txt': 'text/plain',
  };
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url!, 'http://local').pathname;
    const file = join(directory, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
    if (!file.startsWith(scope + '/')) {
      res.writeHead(404).end();
      return;
    }
    try {
      const bytes = await readFile(file);
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
          'Content-Security-Policy': csp,
          'X-Content-Type-Options': 'nosniff',
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing local port');
  return {
    url: `http://127.0.0.1:${address.port}/games/foldgarden/`,
    async close() {
      await new Promise<void>((ok) => {
        server.close(() => ok());
        server.closeAllConnections();
      });
      await rm(directory, { recursive: true, force: true });
    },
  };
}
for (const mode of ['model', 'lower resolution', 'plan']) {
  test(`replays the final chapter offline in ${mode} on the assembled route`, async ({
    page,
    context,
  }, info) => {
    test.setTimeout(120000);
    const local = await assembledGarden();
    const seen = new Set<string>(),
      violations: string[] = [];
    const g = createGarden(46);
    let restored = g;
    const moves = solveVisible(g).moves!;
    for (const move of moves.slice(0, -1))
      restored =
        move.kind === 'turn' ? turnGarden(restored, move.tile) : liftGarden(restored, move.tile);
    const last = moves.at(-1)!;
    const solved =
      last.kind === 'turn' ? turnGarden(restored, last.tile) : liftGarden(restored, last.tile);
    const model = {
      version: 3,
      unlocked: 47,
      medals: Array(48).fill(0),
      garden: restored,
      settings: { music: false, sfx: false, reducedMotion: mode === 'lower resolution' },
      lowQuality: mode === 'lower resolution',
      tutorial: true,
      remixes: 0,
    };
    try {
      await page.exposeFunction('recordCsp', (uri: string) => violations.push(uri));
      await page.addInitScript(
        ({ model, mode }) => {
          document.addEventListener('securitypolicyviolation', (e) =>
            (window as any).recordCsp(e.blockedURI),
          );
          if (!localStorage.getItem('foldgarden-save'))
            localStorage.setItem('foldgarden-save', JSON.stringify(model));
          if (mode === 'plan') {
            const original = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: never[]) {
              return /webgl/.test(kind) ? null : original.call(this, kind, ...args);
            } as typeof original;
          }
        },
        { model, mode },
      );
      page.on('request', (req) => seen.add(req.url()));
      await page.goto(local.url);
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.reload();
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
      await context.setOffline(true);
      await page.reload();
      await page.getByTestId('continue').click();
      if (mode === 'plan') await expect(page.locator('.fallback')).toBeVisible();
      else await expect(page.locator('canvas[data-ready=true]')).toBeVisible({ timeout: 45000 });
      for (let angle = 0; angle < (mode === 'model' ? 4 : 1); angle++) {
        if (mode === 'model') await page.getByRole('button', { name: 'Rotate view right' }).click();
        await page.locator(`[data-terrace="${last.tile}"]`).first().click();
        await expect(page.locator('.selected-info')).toContainText(
          'H' + restored.heights[last.tile],
        );
      }
      await page.locator(`[data-action="${last.kind}"]`).click();
      await page.screenshot({
        path: `evidence/remaster/${info.project.name}-advanced-${mode.replaceAll(' ', '-')}.png`,
      });
      await page.evaluate(() => {
        const seen: number[] = [];
        (window as Window & { routeVisits: number[] }).routeVisits = seen;
        new MutationObserver(() => {
          const at = document.querySelector<HTMLElement>('.route-readout')?.dataset.tile;
          if (at !== undefined && seen.at(-1) !== Number(at)) seen.push(Number(at));
        }).observe(document.querySelector('#app')!, {
          subtree: true,
          attributes: true,
          attributeFilter: ['data-tile'],
        });
      });
      await page.locator('[data-action=release]').click();
      await expect(page.getByRole('dialog')).toContainText('The garden awakens');
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('foldgarden-save')!));
      expect(saved.garden).toEqual(releaseSeed(solved));
      expect(saved.medals[g.level]).toBe(medal(saved.garden));
      expect(
        await page.evaluate(() => (window as Window & { routeVisits: number[] }).routeVisits),
      ).toEqual(follow(solved).path);
      expect(violations).toEqual([]);
      expect(
        [...seen].filter((url) => url.startsWith('http') && !url.startsWith(local.url)),
      ).toEqual([]);
    } finally {
      await context.setOffline(false);
      await local.close();
    }
  });
}
test('budget, cancellation, focus and a failed route keep the same terrace state', async ({
  page,
}) => {
  const g = createGarden(0);
  g.moves = g.budget;
  await page.addInitScript(
    (g) =>
      localStorage.setItem(
        'foldgarden-save',
        JSON.stringify({
          version: 3,
          unlocked: 0,
          medals: Array(48).fill(0),
          garden: g,
          settings: { music: false, sfx: false, reducedMotion: true },
          lowQuality: true,
          tutorial: true,
          remixes: 0,
        }),
      ),
    g,
  );
  await page.goto('/');
  await page.getByTestId('continue').click();
  const canvas = page.locator('canvas[data-ready=true]');
  await expect(canvas).toBeVisible({ timeout: 45000 });
  const before = await page.locator('.selected-info').innerText();
  await canvas.dispatchEvent('pointerdown', {
    pointerId: 8,
    isPrimary: true,
    clientX: 130,
    clientY: 180,
  });
  await canvas.dispatchEvent('pointercancel', { pointerId: 8 });
  await canvas.dispatchEvent('pointerup', {
    pointerId: 8,
    isPrimary: true,
    clientX: 130,
    clientY: 180,
  });
  await expect(page.locator('.selected-info')).toHaveText(before, { useInnerText: true });
  await expect(page.locator('[data-action=turn]')).toBeDisabled();
  await page.locator('[data-action=release]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.feedback')).toContainText(follow(g).reason);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('foldgarden-save')!).garden),
  ).toEqual(releaseSeed(g));
});
test('decodes the complete ceramic score and cue library locally', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  const files = (await import('node:fs/promises')).readdir('public/studio/audio');
  const results = await page.evaluate(
    async (names) => {
      const audio = new OfflineAudioContext(1, 1, 24000),
        lengths = [];
      for (const name of names) {
        const response = await fetch('./studio/audio/' + name);
        const decoded = await audio.decodeAudioData(await response.arrayBuffer());
        lengths.push(decoded.duration);
      }
      return lengths;
    },
    await files,
  );
  expect(results.filter((d) => Math.abs(d - 90) < 0.05)).toHaveLength(6);
  expect(results.filter((d) => d > 0 && d < 5)).toHaveLength(24);
});

test('daily and remix restore their seed and title without advancing the campaign', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: never[]) {
      return /webgl/.test(kind) ? null : original.call(this, kind, ...args);
    } as typeof original;
  });
  for (const [mode, title] of [
    ['daily', 'Daily arrangement'],
    ['remix', 'Chapter remix'],
  ]) {
    await page.goto('/');
    await page.locator('[data-action=' + mode + ']').click();
    await expect(page.locator('.scene-heading')).toContainText(title);
    const getSave = () => page.evaluate(() => JSON.parse(localStorage.getItem('foldgarden-save')!));
    const started = await getSave();
    await page.getByTestId('pause').click();
    await page.getByTestId('restart').click();
    expect((await getSave()).garden).toEqual(started.garden);
    await page.reload();
    await page.getByTestId('continue').click();
    await expect(page.locator('.scene-heading')).toContainText(title);
    await page.locator('[data-action=release]').click();
    const saved = await getSave();
    expect(saved.garden).toEqual(releaseSeed(started.garden));
    expect(saved.medals).toEqual(started.medals);
    expect(saved.unlocked).toBe(started.unlocked);
  }
});

test.describe('first playable field', () => {
  test.use({ serviceWorkers: 'block' });
  test('a late mesh keeps the live garden plan available and preserves its selection', async ({
    page,
    context,
    browserName,
  }) => {
    let resume!: () => void;
    const pending = new Promise<void>((ok) => {
      resume = ok;
    });
    await page.route('**/studio/terraces.glb', async (route) => {
      await pending;
      await route.continue();
    });
    try {
      await page.goto('/');
      await page.getByTestId('new-game').click();
      const plan = page.locator('.loading-plan');
      await expect(page.getByTestId('game-board')).toBeVisible();
      await plan.locator('[data-terrace="1"]').click();
      await expect(page.locator('.selected-info')).toContainText('T2');
      await page.locator('[data-action=turn]').click();
      await expect(page.locator('.selected-info')).toContainText('West');
      const next = plan.locator('[data-terrace="2"]');
      const box = (await next.boundingBox())!;
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const touch = browserName === 'chromium' ? await context.newCDPSession(page) : null;
      if (touch) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      } else {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
      }
      resume();
      await expect(page.locator('canvas[data-ready=true]')).toBeVisible({ timeout: 45000 });
      await expect(next).toBeVisible();
      await expect(page.locator('.selected-info')).toContainText('T2');
      if (touch)
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await page.mouse.up();
      await expect(plan).toHaveCount(0);
      await expect(page.locator('.dock [data-terrace="2"]')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    } finally {
      resume();
    }
  });
});
