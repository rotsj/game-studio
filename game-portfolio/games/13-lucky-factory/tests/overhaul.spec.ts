import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { restoreSimulation } from '../src/sim/kernel';

test.use({ viewport: { width: 440, height: 956 }, hasTouch: true });

test('captures 01-title through 04-gameover mobile screenshots and verifies layout', async ({
  page,
}) => {
  test.setTimeout(Number(process.env.LUCKY_CAMPAIGN_TIMEOUT_MS) || 60000);
  mkdirSync('screenshots', { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Frame-1 zero-text onboarding
  await page.getByTestId('seed').fill('44');
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Draft recommended part, then spin to trigger combo & tile payout badges
  const rec = page.locator('.choices button.recommended');
  if (await rec.count()) await rec.click();
  else await page.locator('[data-draft]').first().click();

  await expect(page.getByTestId('spin')).toBeVisible();
  await page.getByTestId('spin').tap();
  await expect(page.locator('.tile-payout').first()).toBeVisible();

  // Draft one more part and spin again for a fuller board
  const nextDraft = page.locator('[data-draft]').first();
  if (await nextDraft.count()) await nextDraft.tap();
  await page.getByTestId('spin').tap();
  await expect(page.locator('.tile-payout').first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Trigger genuine insolvency by skipping all drafts/machines
  for (let i = 0; i < 80; i++) {
    if (await page.getByTestId('result').count()) break;
    if (await page.locator('[data-skip="part"]').count())
      await page.locator('[data-skip="part"]').tap();
    if (await page.locator('[data-skip="machine"]').count())
      await page.locator('[data-skip="machine"]').tap();
    if (await page.getByTestId('spin').count())
      await page.getByTestId('spin').tap();
  }
  await expect(page.getByTestId('result')).toBeVisible();
  await expect(page.getByTestId('restart')).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });

  expect(errors).toEqual([]);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [440, 956],
  [1280, 720],
  [1440, 900],
]) {
  test(`keyboard factory, receipt replay and scoped artwork at ${width} × ${height}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByTestId('seed').fill('44');
    await page.getByTestId('new-game').click();
    const draft = page.locator('[data-draft]').first();
    await draft.dispatchEvent('pointerdown');
    await draft.dispatchEvent('pointercancel');
    expect(
      (
        await page.evaluate(
          () => JSON.parse(localStorage.getItem('lucky-factory')!).run,
        )
      ).bag.length,
    ).toBe(6);
    await draft.focus();
    await page.keyboard.press('Enter');
    const bag = page.getByRole('button', { name: 'Bag · 7 parts' });
    await bag.focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.reel button').first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.reel button').first()).toBeFocused();
    await page.locator('.machine-belt button').last().focus();
    await page.keyboard.press('Tab');
    const spin = page.getByTestId('spin');
    await expect(spin).toBeFocused();
    const previous = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('lucky-factory')!),
    );
    const host = restoreSimulation(previous.run, previous.checkpoint);
    host.dispatch({ type: 'SPIN', payload: {} });
    await spin.evaluate((b: HTMLButtonElement) => {
      b.click();
      b.click();
    });
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('lucky-factory')!),
    );
    expect(saved.run.spins).toBe(1);
    expect(saved.checkpoint).toBe(host.save());
    expect(saved.receipt.draw).toHaveLength(7);
    if (width < 720)
      await page
        .getByRole('button', { name: 'Shift receipt', exact: true })
        .click();
    const ledger =
      width < 720 ? page.getByRole('dialog') : page.locator('.ledger-desk');
    await ledger.getByRole('button', { name: /Bag draw/ }).click();
    expect(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem('lucky-factory')!).checkpoint,
      ),
    ).toBe(saved.checkpoint);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
    expect(
      await page
        .locator('.belt-track')
        .evaluate((el) => getComputedStyle(el, '::before').animationName),
    ).toBe('none');
    await page.screenshot({
      path: `evidence/${info.project.name}-receipt-${width}.png`,
    });
  });
}

test('the offline catalogue pairs every illustration with its original rule', async ({
  page,
  context,
}) => {
  const { SYMBOLS, MACHINES } = await import('../src/factory');
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /Parts & records/ }).click();
  const actual = await page.locator('.paper details').evaluateAll((items) =>
    items.map((item) => ({
      href: item.querySelector('use')?.getAttribute('href'),
      name: item.querySelector('summary')?.textContent,
      rule: item.querySelector('p')?.textContent,
    })),
  );
  expect(actual).toEqual(
    [...SYMBOLS, ...MACHINES].map((d) => ({
      href: './workshop/catalogue.svg#' + d.id,
      name: d.name,
      rule: d.description,
    })),
  );
  await page.locator('summary').last().click();
  await expect(
    page.locator('.paper details').last().locator('p'),
  ).toBeVisible();
});

test('a machine receipt traces the original slots without dispatching', async ({
  page,
}) => {
  const { starter, spin } = await import('../src/factory');
  const { choose } = await import('./policy');
  const run = starter(0, 1);
  while (run.spins < 41) {
    choose(run);
    spin(run);
  }
  choose(run);
  await page.addInitScript((run) => {
    localStorage.setItem(
      'lucky-factory',
      JSON.stringify({
        v: 3,
        run,
        settings: { music: false, sfx: false, reducedMotion: false },
        tutorial: true,
        wins: 0,
        losses: 0,
        best: run.contract,
        recorded: false,
        mastery: [0, 0, 0, 0, 0, 0],
      }),
    );
  }, run);
  await page.setViewportSize({ width: 1280, height: 720 });
  const start = new Date('2026-01-01T12:00:00Z');
  await page.clock.install({ time: start });
  await page.goto('/');
  await page.getByTestId('continue').click();
  await page.clock.pauseAt(new Date(start.getTime() + 60000));
  await page.getByTestId('spin').click();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lucky-factory')!),
  );
  const records = saved.receipt
    .records as import('../src/factory').ProductionRecord[];
  const row = records.findIndex(
    (r) => r.kind === 'machine' && r.coins > 0 && r.slots.length > 0,
  );
  expect(row).toBeGreaterThan(-1);
  const entry = page.locator('.ledger-desk li button').nth(row);
  await entry.scrollIntoViewIfNeeded();
  const box = (await entry.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // The automatic receipt advances while a player holds the chosen row.
  await page.clock.runFor(540);
  await page.mouse.up();
  await page.clock.runFor(540);
  await expect(entry).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('.machine-lead path')).toHaveAttribute(
    'd',
    /^M.+H.+V/,
  );
  const highlighted = await page
    .locator('.reel button')
    .evaluateAll((buttons) =>
      buttons.flatMap((button, i) => (button.classList.contains('current') ? [i] : [])),
    );
  expect(highlighted).toEqual([...records[row].slots].sort((a, b) => a - b));
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('lucky-factory')!).checkpoint,
    ),
  ).toBe(saved.checkpoint);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.machine-lead')).toHaveCount(0);
});
