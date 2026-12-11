import { test, expect } from '@playwright/test';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { move, start, missions } from '../src/rules';
import { solve } from './solver';

test('ink plates, HUD and forecast fit all five target frames', async ({ page }, info) => {
  await mkdir('evidence', { recursive: true });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page
      .locator('.watch-title img')
      .evaluate(async (img) => (img as HTMLImageElement).decode());
    await page.evaluate(() => document.fonts.ready);
    const board = (await page.getByTestId('game-board').boundingBox())!;
    expect(board.width / board.height).toBeCloseTo(5 / 6);
    expect(board.width / 5).toBeGreaterThanOrEqual(48);
    if (width === 320 || width === 390) expect(board.width).toBe(width - 40);
    const controls = (await page.getByTestId('wait').boundingBox())!;
    expect(controls.y + controls.height).toBeLessThanOrEqual(height);
    await page.screenshot({ path: `evidence/${info.project.name}-final-${width}x${height}.png` });
  }
});

test('same saved pickup, focus, cancellation and repeated action preserve the next decision', async ({
  page,
}) => {
  const archived = JSON.parse(await readFile('tests/fixtures/v5-first-pickup.json', 'utf8'));
  const prior = archived.state;
  expect(prior).toEqual(move(start(), { x: 2, y: 3 }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((saved) => {
    localStorage.setItem('rookwake-save', JSON.stringify(saved));
  }, archived);
  await page.goto('/');
  const tile = page.locator('[data-cell="4,3"]');
  await tile.focus();
  await expect(page.locator('#preview')).toContainText('Chain ×2');
  await expect(page.locator('.destination-tag')).toHaveText('E3 · 2 sq · Light');
  const box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(0, 0);
  await page.mouse.up();
  const current = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state);
  expect(await current()).toEqual(prior);
  await tile.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  expect(await current()).toEqual(move(prior, { x: 4, y: 3 }));
  await page.keyboard.press('Escape');
  await page.getByTestId('resume').press('Enter');
  await expect(tile).toBeFocused();
  await expect(page.locator('.board .imprint')).toHaveCount(0);
});

test('all local cues decode and complete offline watches share the same archived artwork', async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  const files = (await readdir('public/audio')).filter((n) => n.endsWith('.ogg'));
  const inventory = JSON.parse(await readFile('scripts/audio-inventory.json', 'utf8'));
  const frames = await page.evaluate(async (names) => {
    const audio = new AudioContext(),
      result: Record<string, number> = {};
    for (const name of names) {
      const r = await fetch('./audio/' + name);
      if (!r.ok) throw Error(name + ' ' + r.status);
      const buffer = await audio.decodeAudioData(await r.arrayBuffer());
      result[name] = buffer.duration;
    }
    await audio.close();
    return result;
  }, files);
  for (const name of files)
    expect(frames[name]).toBeCloseTo(inventory[name.slice(0, -4)].samples / 48000, 1);
  // These are normal DOM button activations. Each watch must also unlock the next while disconnected.
  for (let i = 0; i < missions.length; i++) {
    await expect(page.locator('h1')).toHaveText(missions[i].name);
    await page
      .locator('.seascape')
      .first()
      .evaluate(async (e) => (e as HTMLImageElement).decode());
    const solution = solve(start(i))!;
    for (const to of solution.actions) {
      const target =
        to === 'wait' ? page.getByTestId('wait') : page.locator(`[data-cell="${to.x},${to.y}"]`);
      await target.press('Enter');
    }
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!).state),
    ).toEqual(solution.state);
    if (i < missions.length - 1) await page.getByTestId('next').press('Enter');
  }
});

test('installed game migrates v2, v3 and v4 profiles while offline', async ({ context, page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.close();
  for (const version of [2, 3, 4]) {
    const restored = await context.newPage();
    await restored.addInitScript((schema) => {
      localStorage.setItem(
        'rookwake-save',
        JSON.stringify({
          version: schema,
          unlocked: 7,
          medals: [3, 2, 1],
          settings: { music: false, sfx: false, reducedMotion: true },
        }),
      );
    }, version);
    await restored.goto('/');
    await restored.locator('[data-cell="2,3"]').press('Enter');
    const save = await restored.evaluate(() => JSON.parse(localStorage.getItem('rookwake-save')!));
    expect(save).toMatchObject({
      version: 5,
      unlocked: 7,
      settings: { music: false, sfx: false, reducedMotion: true },
      state: { mission: 0, turn: 1, rescued: 1, score: 100 },
    });
    expect(save.medals.slice(0, 3)).toEqual([3, 2, 1]);
    await restored.close();
  }
});
