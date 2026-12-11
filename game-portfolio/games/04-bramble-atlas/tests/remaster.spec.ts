import { test, expect } from './muted-browser';
import { endTurn, fresh, intent, play, turnLimit, type Run } from '../src/rules';
import { readFile, readdir } from 'node:fs/promises';

test('cancel, simultaneous touch, keyboard and offline v5 continuation', async ({
  page,
  context,
}) => {
  const origin = fresh(83588, 1);
  const old = {
    version: 5,
    run: origin,
    settings: { music: false, sfx: false, reducedMotion: true },
    wins: 0,
    best: 0,
    volumes: 2,
    bestScore: 0,
  };
  await page.goto('/');
  await page.evaluate(
    (profile) => localStorage.setItem('bramble-atlas-profile', JSON.stringify(profile)),
    old,
  );
  await page.reload();
  await page.getByTestId('continue').tap();
  const read = (): Promise<Run> =>
    page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run);
  const fern = page.locator('[data-card="fern"]').first();
  const box = (await fern.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await fern.dispatchEvent('pointerup', {
    pointerId: 79,
    isPrimary: false,
    clientX: box.x + 8,
    clientY: box.y + 8,
  });
  expect(await read()).toEqual(origin);
  await page.mouse.move(1, 1);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.up();
  expect(await read()).toEqual(origin);
  await fern.focus();
  await page.keyboard.press('Enter');
  const expected = play(origin, 'fern');
  expect(await read()).toEqual(expected);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByTestId('continue').tap();
    expect(await read()).toEqual(expected);
    await expect(page.locator('.enemy-intent')).toContainText(intent(expected) + ' incoming');
    await expect(page.locator('.dusk')).toContainText(
      turnLimit(expected) - expected.turn + 1 + ' turns',
    );
    await page.locator('[data-action="end-turn"]').tap();
    expect(await read()).toEqual(endTurn(expected));
    await expect(page.locator('.creature')).toHaveAttribute(
      'src',
      /\/(stag|heron|tyrant|howler|choir)\.webp$/,
    );
  } finally {
    await context.setOffline(false);
  }
});

test('each sound decodes and each large specimen matches its rule ID', async ({ page }) => {
  test.setTimeout(75000);
  await page.goto('/');
  const sounds = (await readdir('public/sound')).filter((f) => f.endsWith('.ogg'));
  const { cards } = await import('../src/rules');
  const images = cards.map((c) => './plates/card-' + c.id + '.webp');
  const result = await page.evaluate(
    async ({ sounds, images }) => {
      const ac = new AudioContext(),
        durations: number[] = [],
        sizes: number[][] = [];
      try {
        for (const file of sounds) {
          const buffer = await ac.decodeAudioData(
            await (await fetch('./sound/' + file)).arrayBuffer(),
          );
          durations.push(buffer.duration);
        }
      } finally {
        await ac.close();
      }
      for (const src of images) {
        const img = new Image();
        img.src = src;
        await img.decode();
        sizes.push([img.naturalWidth, img.naturalHeight]);
      }
      return { durations, sizes };
    },
    { sounds, images },
  );
  expect(result.sizes).toEqual(Array.from({ length: 30 }, () => [768, 1152]));
  expect(result.durations.filter((d) => Math.abs(d - 90) < 0.05)).toHaveLength(8);
  expect(result.durations.filter((d) => d > 0 && d <= 1)).toHaveLength(30);
  expect(await readFile('public/type/neuton-OFL.txt', 'utf8')).toContain('Open Font License');
});

test('smallest hand pages horizontally and its end-turn action stays fully onscreen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const button = page.getByRole('button', { name: 'Page through your hand' });
  const before = await page.locator('.hand').evaluate((e) => e.scrollLeft);
  await button.tap();
  await expect
    .poll(() => page.locator('.hand').evaluate((e) => e.scrollLeft))
    .toBeGreaterThan(before);
  const box = (await page.locator('[data-action="end-turn"]').boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(568);
});

test('original opening seed reaches its exact loss and deterministic checkpoint', async ({
  page,
}) => {
  const { createBrambleAtlasHost, retryEncounter } = await import('../src/rules');
  const { chooseAction } = await import('./policy');
  const host = createBrambleAtlasHost({ seed: 83491, style: 0 });
  let before = host.getState().entities;
  for (let n = 0; n < 600; n++) {
    const r = host.getState().entities;
    if (r.phase === 'lost') break;
    before = r;
    const a = chooseAction(r);
    host.dispatch(
      a.kind === 'play'
        ? { type: 'PLAY_CARD', payload: { id: a.id } }
        : a.kind === 'end'
          ? { type: 'END_TURN', payload: {} }
          : a.kind === 'reward'
            ? { type: 'CHOOSE_REWARD', payload: { id: a.id } }
            : { type: 'CHOOSE_ROUTE', payload: { choice: a.id as 'shelter' | 'ridge' } },
    );
  }
  expect(host.getState().entities).toMatchObject({
    phase: 'lost',
    encounter: 11,
    spirit: 0,
    foe: 2,
  });
  await page.addInitScript(
    (run) =>
      localStorage.setItem(
        'bramble-atlas-profile',
        JSON.stringify({
          version: 5,
          run,
          settings: { music: false, sfx: false, reducedMotion: true },
          wins: 0,
          volumes: 1,
          best: 11,
          bestScore: run.score,
        }),
      ),
    before,
  );
  await page.goto('/');
  await page.getByTestId('continue').tap();
  await page.locator('[data-action=end-turn]').tap();
  const read = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run);
  expect(await read()).toEqual(host.getState().entities);
  await page.getByTestId('restart').tap();
  expect(await read()).toEqual(retryEncounter(host.getState().entities));
});
