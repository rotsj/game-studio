import { expect, test, type Page } from '@playwright/test';
import { createServer } from 'node:http';
import { cp, mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { finalizeGame } from '../../../tools/arcade-build.mjs';
import { STAGES, apply, freshBoard, solve, type Board } from '../src/rules';
import { fresh, type Save } from '../src/session';

const scope = '/games/junction-bloom/';
const action = (p: Page) => p.locator('.actions [data-a=dispatch]');
const saved = (p: Page): Promise<Save> =>
  p.evaluate(() => JSON.parse(localStorage.getItem('junction-bloom-save')!));
function snapshot(id: number, board: Board): Save {
  return {
    ...fresh(),
    unlocked: 47,
    music: false,
    sfx: false,
    active: { mode: 'career', stage: id, board, day: '2026-12-11', index: 0, streak: 0, total: 0 },
  };
}
async function restore(page: Page, id: number, board: Board) {
  await page.goto('/');
  await page.evaluate(
    (save) => localStorage.setItem('junction-bloom-save', JSON.stringify(save)),
    snapshot(id, board),
  );
  // Set storage after pagehide so the departing tab cannot overwrite the fixture.
  await page.addInitScript(
    (save) => {
      if (!sessionStorage.getItem('fixture-used')) {
        localStorage.setItem('junction-bloom-save', JSON.stringify(save));
        sessionStorage.setItem('fixture-used', '1');
      }
    },
    snapshot(id, board),
  );
  await page.reload();
  await page.locator('[data-a=continue]').click();
}
const proof = async (page: Page, name: string) =>
  page.screenshot({ path: 'evidence/' + name + '.png', animations: 'disabled' });
test('held crossing, pointer cancellation, keyboard commit and failure receipt in compact reduced motion', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const s = STAGES[0];
  let b = freshBoard(s);
  for (const a of solve(s)) {
    b = apply(s, b, a).board;
    if (b.node === 'j2') break;
  }
  expect(b.node).toBe('j2');
  if (apply(s, b, { kind: 'dispatch' }).board.node !== 'cross')
    b = apply(s, b, { kind: 'toggle', lever: 2 }).board;
  for (let i = 0; i < s.traffic.length && !apply(s, b, { kind: 'dispatch' }).loss; i++)
    b = apply(s, b, { kind: 'wait' }).board;
  await restore(page, 0, b);
  const p = action(page),
    box = (await p.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('.live-state')).toContainText('Freight collision');
  const original = (await saved(page)).active;
  await proof(page, info.project.name + '-crossing');
  for (const selector of ['.live-state', '.traffic', '.actions', '.forecast-tag', '.graph-wrap']) {
    const r = (await page.locator(selector).boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.y + r.height).toBeLessThanOrEqual(568);
  }
  await page.mouse.move(0, 0);
  await expect(page.locator('.ghost-train')).toHaveCount(0);
  await page.mouse.up();
  expect((await saved(page)).active).toEqual(original);
  await p.focus();
  await page.keyboard.down('Space');
  await expect(page.locator('.ghost-train')).toBeVisible();
  await page.addStyleTag({ content: 'html{filter:grayscale(1)}' });
  await proof(page, info.project.name + '-keyboard-grayscale');
  await page.keyboard.up('Space');
  await expect(page.getByRole('dialog')).toContainText('Freight collision');
  expect((await saved(page)).active?.board.moves).toBe(b.moves + 1);
  await proof(page, info.project.name + '-held-receipt');
});
test('the keyed diagram and its focused point survive previews, free throws and a mirrored two-beat return', async ({
  page,
}) => {
  const s = STAGES[5];
  let b = freshBoard(s);
  for (const a of solve(s)) {
    b = apply(s, b, a).board;
    if (b.node === 'j2') break;
  }
  expect(b.node).toBe('j2');
  if (apply(s, b, { kind: 'dispatch' }).board.node !== 'loop')
    b = apply(s, b, { kind: 'toggle', lever: 2 }).board;
  for (let i = 0; i < 2; i++) b = apply(s, b, { kind: 'dispatch' }).board;
  expect(b.node).toBe('stamp');
  await restore(page, 5, b);
  const at = b.moves;
  await expect(action(page)).toContainText('2 beats');
  await action(page).press('Enter');
  expect((await saved(page)).active!.board.moves).toBe(at + 2);
  const original = await page.locator('[data-stop=j0]').elementHandle();
  const lever = page.locator('.junction-switch');
  await lever.focus();
  await page.keyboard.down('Enter');
  await expect(page.locator('.forecast-tag')).toContainText('New exit');
  await page.keyboard.up('Enter');
  await expect(lever).toBeFocused();
  expect(await page.evaluate((n) => n === document.querySelector('[data-stop=j0]'), original)).toBe(
    true,
  );
  expect((await saved(page)).active!.board.moves).toBe(at + 2);
  await page.locator('[data-a=pause]').click();
  await page.locator('[data-a=resume]').click();
  expect((await saved(page)).active!.board.moves).toBe(at + 2);
});
test('all 48 service diagrams keep direction arrows clear of printed stop names', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await restore(page, 0, freshBoard(STAGES[0]));
  const overlaps: string[] = [];
  for (const s of STAGES) {
    await page.evaluate((id) => {
      const click = (query: string) => (document.querySelector(query) as HTMLButtonElement).click();
      click('[data-a=pause]');
      click('[data-a=home]');
      click('[data-a=map]');
      click('[data-stage="' + id + '"]');
    }, s.id);
    overlaps.push(
      ...(await page.evaluate((id) => {
        const bad: string[] = [];
        for (const edge of document.querySelectorAll('[data-edge]')) {
          if (!edge.querySelector('.direction'))
            bad.push(id + ' missing arrow ' + edge.getAttribute('data-edge'));
        }
        for (const a of document.querySelectorAll('.direction')) {
          const r = a.getBoundingClientRect();
          for (const n of document.querySelectorAll('.stop-name')) {
            const z = n.getBoundingClientRect();
            if (r.left < z.right && r.right > z.left && r.top < z.bottom && r.bottom > z.top)
              bad.push(id + ' ' + a.parentElement?.getAttribute('data-edge') + ' ' + n.textContent);
          }
        }
        return bad;
      }, s.id)),
    );
  }
  await page.locator('.station-target').click();
  await proof(page, info.project.name + '-late');
  expect(overlaps).toEqual([]);
});
test('assembled scope installs every plate and cue, decodes both lines and settles the original Daily offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  await mkdir('.cache', { recursive: true });
  const dir = await mkdtemp('.cache/arcade-fixture-');
  await cp('dist', dir, { recursive: true });
  const load = (x: string) => readFile('../../arcade/' + x, 'utf8');
  await finalizeGame(
    path.resolve(dir),
    { slug: '27-junction-bloom' },
    await load('game-service-worker.js'),
    await load('game-navigation.js'),
    await load('public/updates.js'),
  );
  const csp = (await readFile('public/_headers', 'utf8')).match(
    /Content-Security-Policy: (.*)/,
  )![1];
  const mime: Record<string, string> = {
    '.js': 'text/javascript',
    '.html': 'text/html',
    '.css': 'text/css',
    '.m4a': 'audio/mp4',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
  };
  const server = createServer(async (req, res) => {
    const u = new URL(req.url!, 'http://local');
    if (!u.pathname.startsWith(scope)) {
      res.writeHead(404).end();
      return;
    }
    const item = u.pathname.slice(scope.length) || 'index.html';
    try {
      const bytes = await readFile(path.join(dir, item));
      res
        .writeHead(200, {
          'Content-Type': mime[path.extname(item)] ?? 'text/plain',
          'Content-Security-Policy': csp,
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing port');
  const url = 'http://127.0.0.1:' + address.port + scope;
  const blocked: string[] = [];
  page.on('console', (msg) => {
    if (/violates.*Content Security Policy|Refused to load/i.test(msg.text()))
      blocked.push(msg.text());
  });
  try {
    await page.clock.setFixedTime(new Date('2026-11-30T23:58:00Z'));
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const files = await page.evaluate(async () => {
      const cache = await caches.open(
        (await caches.keys()).find((x) => x.includes('27-junction-bloom'))!,
      );
      return (await cache.keys()).map((x) => new URL(x.url).pathname);
    });
    expect(files.every((x) => x.startsWith(scope))).toBe(true);
    expect(files.filter((x) => x.endsWith('.webp'))).toHaveLength(7);
    expect(files.filter((x) => x.endsWith('.m4a'))).toHaveLength(5);
    await page.locator('[data-a=daily]').click();
    await context.setOffline(true);
    await page.clock.setFixedTime(new Date('2026-12-01T00:01:00Z'));
    const audio = await page.evaluate(async () => {
      const ctx = new OfflineAudioContext(2, 128, 48000),
        rows = [];
      for (const name of ['mechanisms', 'platform-0', 'platform-1', 'line-0', 'line-1']) {
        const r = await fetch('./sound/' + name + '.m4a');
        const b = await ctx.decodeAudioData(await r.arrayBuffer());
        const ch = b.getChannelData(0);
        rows.push({
          name,
          channels: b.numberOfChannels,
          channelDifference:
            b.numberOfChannels === 1
              ? 0
              : ch.reduce(
                  (maximum, value, i) =>
                    i % 127 ? maximum : Math.max(maximum, Math.abs(value - b.getChannelData(1)[i])),
                  0,
                ),
          seconds: b.duration,
          jump: Math.abs(ch[0] - ch[ch.length - 1]),
        });
      }
      return rows;
    });
    for (const cue of audio) {
      if (cue.name === 'mechanisms') {
        expect([1, 2]).toContain(cue.channels);
        expect(cue.channelDifference).toBeLessThan(0.0001);
      } else expect(cue.channels).toBe(2);
      expect(cue.seconds).toBeCloseTo(
        cue.name === 'mechanisms' ? 19.5 : cue.name.startsWith('line') ? 64 : 24,
        0,
      );
    }
    const id = (await saved(page)).active!.stage;
    for (const a of solve(STAGES[id]))
      await page
        .locator(a.kind === 'toggle' ? `[data-l="${a.lever}"]` : `.actions [data-a=${a.kind}]`)
        .click();
    await expect(page.getByRole('dialog')).toContainText('ROUTE COMPLETE');
    await proof(page, info.project.name + '-offline-win');
    await page.locator('[data-a=claim]').click();
    await page.reload();
    await page.locator('[data-a=continue]').click();
    expect((await saved(page)).active).toMatchObject({ day: '2026-11-30', index: 1 });
    await writeFile(
      'evidence/' + info.project.name + '-sound.json',
      JSON.stringify({ audio, cached: files.length, blocked }, null, 2),
    );
    expect(blocked).toEqual([]);
  } finally {
    await context.setOffline(false);
    await new Promise<void>((ok) => server.close(() => ok()));
  }
});

test('cab arrives along the committed rail and reduced motion snaps to the same anchor', async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.locator('[data-a=new]').evaluate((el) => (el as HTMLButtonElement).click());
  const pos = () => page.locator('.passenger').getAttribute('transform');
  const start = await pos();
  await action(page).evaluate((el) => (el as HTMLButtonElement).click());
  expect((await saved(page)).active!.board.node).toBe('j0');
  await page.clock.runFor(60);
  const midway = await pos();
  expect(midway).not.toBe(start);
  await page.clock.runFor(100);
  const end = await pos();
  expect(midway).not.toBe(end);
  expect(end).toBe(await page.locator('[data-stop=j0]').getAttribute('transform'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await action(page).evaluate((el) => (el as HTMLButtonElement).click());
  const dest = (await saved(page)).active!.board.node;
  expect(await pos()).toBe(
    await page.locator('[data-stop="' + dest + '"]').getAttribute('transform'),
  );
});
