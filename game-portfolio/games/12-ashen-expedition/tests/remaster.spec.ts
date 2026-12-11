import { expect, test } from '@playwright/test';
import { createAshenHost } from '../src/sim/kernel';
import { tileAt } from '../src/rules';

test('seeded Vanguard trap, interrupted reveal, canceled tap and legacy fog restore', async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  const seed = 16,
    host = createAshenHost(seed);
  const opening = host.dispatch({
    type: 'START_RUN',
    payload: { classId: 'vanguard', seed, oath: 'standard', mode: 'campaign' },
  }).snapshot.entities.run;
  expect(tileAt(opening, { x: 1, y: 8 })).toBe('trap');
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('seed').fill(String(seed));
  await page.locator('[data-class=vanguard]').click();
  const board = page.getByTestId('game-board');
  const box = (await board.boundingBox())!;
  await page.mouse.move(box.x + box.width / 6, box.y + (box.height * 8.5) / 11);
  await page.mouse.down();
  await expect(page.locator('[data-focus-label]')).toHaveText('trap');
  await board.dispatchEvent('pointercancel', { pointerId: 1, isPrimary: true });
  await page.mouse.up();
  const state = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ashen-expedition-save')!).run);
  expect((await state()).turns).toBe(0);
  const old = host.dispatch({ type: 'MOVE', payload: { dx: 0, dy: -1 } }).snapshot.entities.run;
  expect(old.player.hp).toBe(42);
  expect(old.turns).toBe(1);
  expect(
    old.discovered.filter((k) => k.startsWith('map-') && !opening.discovered.includes(k)),
  ).toEqual(['map-1-1-5', 'map-1-0-6', 'map-1-2-6', 'map-1-3-7', 'map-1-4-8']);
  expect(old.player.hunger).toBe(35);
  expect(old.player.light).toBe(25);
  await page.evaluate(() =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })),
  );
  expect(await state()).toEqual(old);
  const next = host.dispatch({ type: 'MOVE', payload: { dx: 0, dy: 1 } }).snapshot.entities.run;
  await page.evaluate(() =>
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })),
  );
  expect(await state()).toEqual(next);
  // Tile (0,6) has left current sight but stays on the newly charted border.
  const rememberedInk = () =>
    board.evaluate((el) => {
      const canvas = el as HTMLCanvasElement;
      const c = canvas.getContext('2d')!;
      return Array.from(
        c.getImageData(Math.floor(canvas.width / 18), Math.floor((canvas.height * 6.5) / 11), 2, 2)
          .data,
      );
    });
  const ink = await rememberedInk();
  await page.getByTestId('pause').click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const k = 'ashen-expedition-save',
      s = JSON.parse(localStorage.getItem(k)!);
    delete s.kernelCheckpoint;
    delete s.settings.highContrast;
    localStorage.setItem(k, JSON.stringify(s));
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').click();
  expect(await state()).toEqual(next);
  await expect(board).toHaveAttribute('data-ready', 'true');
  await expect.poll(rememberedInk).toEqual(ink);
  await page.getByTestId('satchel').click();
  await expect(page.locator('.items')).toContainText('Sealed blade');
  await expect(page.getByTestId('game-board')).toHaveAttribute('data-ready', 'true');
  const chart = (await page.getByTestId('game-board').boundingBox())!;
  const danger = (await page.locator('.intent').boundingBox())!;
  const satchel = (await page.locator('.inventory').boundingBox())!;
  expect(chart.y + chart.height).toBeLessThanOrEqual(danger.y);
  expect(danger.y + danger.height).toBeLessThanOrEqual(satchel.y + 1);
  expect(satchel.y + satchel.height).toBeLessThanOrEqual(957);
  await page.locator('[data-item="0"]').click();
  await expect(page.locator('.discovery')).toContainText('Moss Blade 1');
});

test('quiet compact chart keeps actions visible and decodes each scoped sound', async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByTestId('settings').click();
  await expect(page.getByTestId('reducedMotion')).toBeChecked();
  await page.getByTestId('highContrast').check();
  await page.getByTestId('back').click();
  await page.locator('[data-action=daily]').click();
  await expect(page.locator('main')).toHaveClass('quiet');
  const board = await page.getByTestId('game-board').boundingBox();
  expect(board?.width).toBe(288);
  for (const button of await page.locator('[data-dir],.action-row button').all()) {
    const b = (await button.boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(568);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator('[data-dir=up]')).toHaveCSS('min-height', '52px');
  const samples = await page.evaluate(async () => {
    const ctx = new AudioContext(),
      names = [
        'step',
        'steel',
        'hurt',
        'trap',
        'find',
        'shrine',
        'warn',
        'guardian',
        'descent',
        'quiet',
        'motif',
      ].flatMap((n) => [0, 1, 2, 3].map((i) => n + '-' + i));
    for (const n of ['score', 'room']) for (let i = 0; i < 5; i++) names.push(n + '-' + i);
    const results = [];
    for (const n of names) {
      const buf = await ctx.decodeAudioData(
        await (await fetch('./sound/' + n + '.ogg')).arrayBuffer(),
      );
      results.push({ name: n, seconds: buf.duration, channels: buf.numberOfChannels });
    }
    await ctx.close();
    return results;
  });
  expect(samples).toHaveLength(54);
  for (const r of samples) {
    expect(r.channels).toBe(1);
    expect(r.seconds).toBeGreaterThan(0.1);
    if (r.name.startsWith('score')) expect(r.seconds).toBeCloseTo(50, 1);
    if (r.name.startsWith('room')) expect(r.seconds).toBeCloseTo(60, 1);
  }
});
