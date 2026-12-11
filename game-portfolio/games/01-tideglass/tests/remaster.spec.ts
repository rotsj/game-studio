import { test, expect, type Page } from './muted-browser';
import { makeChart, trace, suggestedTurn, turn } from '../src/game';

async function tabTo(page: Page, selector: string) {
  for (let n = 0; n < 65; n++) {
    if (await page.locator(selector).evaluate((el) => el === document.activeElement)) return;
    const webkit = page.context().browser()?.browserType().name() === 'webkit';
    await page.keyboard.press(webkit ? 'Alt+Tab' : 'Tab');
  }
  throw Error('Could not reach ' + selector + ' by tabbing');
}
test('keyboard voyage retains tile focus, pauses, and lights the harbour', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, '[data-testid=new-game]');
  await page.keyboard.press('Enter');
  let chart = makeChart(0);
  while (chart.status === 'playing') {
    const index = suggestedTurn(chart);
    await tabTo(page, `[data-tile="${index}"]`);
    await page.keyboard.press('Space');
    chart = turn(chart, index);
    await expect(page.getByTestId('score')).toHaveText(String(chart.score).padStart(3, '0'));
    if (chart.used === 1) {
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('resume')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator(`[data-tile="${index}"]`)).toBeFocused();
    }
  }
  await expect(page.getByRole('dialog')).toContainText('Beautifully connected.');
  await expect(page.locator('[data-action=next]')).toBeFocused();
  expect(await page.locator('#route-status').textContent()).toContain('1 of 1 lights supplied');
});

test('hold describes the proposed orientation outside the field and cancel restores the score', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const tile = page.locator('[data-tile="11"]'),
    box = (await tile.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('#preview-score')).toContainText('B3 · E W · +100');
  const label = (await page.locator('#preview-score').boundingBox())!;
  const field = (await page.getByTestId('game-board').boundingBox())!;
  expect(label.y).toBeGreaterThanOrEqual(field.y + field.height);
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(page.getByTestId('score')).toHaveText('000');
  await expect(page.locator('#preview-layer')).toBeEmpty();
});

test('the densest chart keeps the full action shelf in view at every review size', async ({
  page,
}) => {
  const chart = makeChart(50);
  await page.addInitScript(
    (current) =>
      localStorage.setItem(
        'tideglass-save',
        JSON.stringify({
          version: 4,
          unlocked: 50,
          medals: Array(60).fill(0),
          records: Array(60).fill(0),
          current,
          settings: { sfx: false, music: false, reducedMotion: false },
          voyages: 1,
          touched: true,
        }),
      ),
    chart,
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [440, 956],
    [1280, 720],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByTestId('continue').tap();
    const board = (await page.getByTestId('game-board').boundingBox())!;
    expect(board.width).toBeCloseTo(board.height, 0);
    if (width === 320) {
      expect(board.width).toBe(288);
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator('.base-board > svg')).toHaveAttribute('viewBox', '0 0 384 384');
      await page.setViewportSize({ width, height });
      await expect(page.locator('.base-board > svg')).toHaveAttribute('viewBox', '12 12 360 360');
    }
    if (width === 390) expect(board.width).toBe(358);
    const sizes = await page
      .locator('.rotatable .tile-hit')
      .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().width));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(47.99);
    for (const selector of ['.tool-shelf', '.telegraph', '.utility', '.route-readout']) {
      const area = (await page.locator(selector).boundingBox())!;
      expect(area.y + area.height, selector + ' at ' + width).toBeLessThanOrEqual(height + 1);
    }
    await expect(page.locator('#route-status')).toContainText(
      `${trace(chart).supplied.length} of ${chart.ends.length} lights supplied`,
    );
    expect(
      await page
        .locator('.harbour-plate i')
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).animationDuration)),
    ).toBe(0);
  }
});

test('all named audio events decode at their shipped duration and sample rate', async ({
  page,
}) => {
  const { readFile } = await import('node:fs/promises');
  const bank = JSON.parse(
    await readFile('../../../asset-production/tideglass/audio/runtime-cues.json', 'utf8'),
  ).assets as Record<string, { samples: number }>;
  await page.goto('/');
  const decoded = await page.evaluate(async (names) => {
    const ctx = new OfflineAudioContext(1, 1, 48000);
    const results = [];
    for (const name of names) {
      const response = await fetch('./audio/' + name + '.ogg');
      if (!response.ok) throw Error(name + ' returned ' + response.status);
      const audio = await ctx.decodeAudioData(await response.arrayBuffer());
      results.push({
        name,
        rate: audio.sampleRate,
        samples: audio.length,
        channels: audio.numberOfChannels,
      });
    }
    return results;
  }, Object.keys(bank));
  expect(decoded.length).toBe(33);
  for (const item of decoded) {
    expect(item.rate).toBe(48000);
    expect(item.channels).toBe(1);
    expect(Math.abs(item.samples - bank[item.name].samples), item.name).toBeLessThan(960);
  }
});

for (const version of [1, 2]) {
  test(`v${version} harbour profile keeps medals, preferences and next chart`, async ({ page }) => {
    await page.addInitScript(
      (version) =>
        localStorage.setItem(
          'tideglass-save',
          JSON.stringify({
            version,
            unlocked: 7,
            medals: [3, 2, 1],
            voyages: 11,
            current: null,
            settings: { music: false, sfx: true, reducedMotion: true },
          }),
        ),
      version,
    );
    await page.goto('/');
    await page.getByTestId('new-game').tap();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tideglass-save')!));
    expect(saved.version).toBe(4);
    expect(saved.medals.slice(0, 3)).toEqual([3, 2, 1]);
    expect(saved.settings).toEqual({ music: false, sfx: true, reducedMotion: true });
    expect(saved.current.level).toBe(7);
  });
}
