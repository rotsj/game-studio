import { test, expect } from '@playwright/test';
import { readdir } from 'node:fs/promises';
import { act, fresh, select } from '../src/sim/rules';

test('settled receipt preserves individual pieces and glaze match across reload', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const id = (name: string) => page.getByTestId(name);
  await id('new-game').press('Enter');
  await id('pot-0').press('Space');
  await id('pot-1').press('Enter');
  await expect(page.locator('.receipt-lines')).toContainText(
    'Amber cup Exact +3',
  );
  await expect(page.locator('.extras')).toContainText('Glaze match +3');
  await id('fire').press('Enter');
  await page.reload();
  await id('continue').press('Enter');
  await expect(page.locator('.slip-head')).toContainText('Firing receipt');
  await expect(page.locator('.receipt-lines')).toContainText(
    'Amber bowl Exact +3',
  );
  await expect(id('pot-0')).toContainText('Exact');
  await id('pause').press('Enter');
  await id('resume').press('Enter');
  await id('pot-2').press('Space');
  await id('pot-3').press('Space');
  await id('fire').press('Space');
  await expect(id('result')).toContainText('Beautifully fired.');
});

test('a canceled hold cannot spend a piece and a fourth piece explains the batch limit', async ({
  page,
}) => {
  await page.goto('/');
  const id = (name: string) => page.getByTestId(name);
  await id('new-game').click();
  const tile = id('pot-0');
  await tile.dispatchEvent('pointerdown', {
    pointerId: 6,
    pointerType: 'touch',
  });
  await tile.dispatchEvent('pointercancel', {
    pointerId: 6,
    pointerType: 'touch',
  });
  await tile.dispatchEvent('click', { detail: 1 });
  await expect(tile).toHaveAttribute('aria-pressed', 'false');
  for (const n of [0, 1, 2, 3]) await id('pot-' + n).click();
  await expect(page.locator('.slip')).toContainText('Batch full');
  await expect(id('pot-3')).toHaveAttribute('aria-pressed', 'false');
  await expect(id('game-board')).toHaveAttribute('data-turn', '0');
});

test('installed studio media decode in both browser engines without a connection', async ({
  page,
  context,
}) => {
  const names = (await readdir('public/audio')).filter((name) =>
    name.endsWith('.ogg'),
  );
  const plates = (await readdir('public/workshop')).filter(
    (name) =>
      name.endsWith('.webp') || name.endsWith('.avif') || name.endsWith('.png'),
  );
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.getByTestId('new-game').click();
  const decoded = await page.evaluate(
    async ({ names, plates }) => {
      const clips = [];
      const context = new AudioContext({ sampleRate: 48000 });
      for (const name of names) {
        const response = await fetch('./audio/' + name);
        const buffer = await context.decodeAudioData(
          await response.arrayBuffer(),
        );
        clips.push([
          name,
          buffer.sampleRate,
          buffer.numberOfChannels,
          buffer.duration,
        ]);
      }
      await context.close();
      for (const name of plates) {
        const image = new Image();
        image.src = './workshop/' + name;
        await image.decode();
      }
      return clips;
    },
    { names, plates },
  );
  expect(decoded).toHaveLength(26);
  expect(
    decoded.every(([, rate, channels]) => rate === 48000 && channels === 1),
  ).toBe(true);
  expect(
    decoded.filter(([, , , duration]) => Number(duration) > 74.9),
  ).toHaveLength(4);
  await page.getByTestId('pot-0').click();
  await page.getByTestId('fire').click();
  await expect(page.getByTestId('score')).toHaveText('3');
});

test('the smallest studio keeps the three-piece receipt, shelf and action controls in view', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  let state = fresh(8);
  for (const action of ['stoke', 'stoke', 'stoke', 'vent'] as const)
    state = act(state, action);
  for (const id of [0, 1, 2]) state = select(state, id);
  await page.addInitScript(
    (value) => localStorage.setItem('kilnkeeper-save', JSON.stringify(value)),
    {
      version: 5,
      started: true,
      unlocked: 8,
      marks: [3, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0],
      settings: { music: false, sfx: false, reducedMotion: true },
      state,
    },
  );
  await page.goto('/');
  await page.getByTestId('continue').click();
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.receipt-lines>span')).toHaveCount(3);
  const bounds = await page.evaluate(() => {
    const box = (s: string) =>
      document.querySelector(s)!.getBoundingClientRect();
    return {
      shelfBottom: box('.pottery-shelf').bottom,
      deckTop: box('.action-deck').top,
      fireBottom: box('.fire-button').bottom,
      height: innerHeight,
    };
  });
  expect(bounds.shelfBottom).toBeLessThanOrEqual(bounds.deckTop + 1);
  expect(bounds.fireBottom).toBeLessThanOrEqual(bounds.height);
  await page.getByTestId('fire').click();
  await expect(page.getByTestId('score')).toHaveText('18');
});
