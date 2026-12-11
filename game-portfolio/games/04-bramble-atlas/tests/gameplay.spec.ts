import { test, expect, type Page } from './muted-browser';
import { type Run, ENCOUNTERS, bossPattern, boss } from '../src/rules';
import { chooseAction, policy } from './policy';
import { writeFile } from 'node:fs/promises';
const read = (page: Page): Promise<Run> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('bramble-atlas-profile')!).run);
async function act(page: Page, r: Run) {
  const a = chooseAction(r);
  if (a.kind === 'play') await page.locator(`[data-card="${a.id}"]`).first().tap();
  else if (a.kind === 'reward') await page.locator(`[data-reward="${a.id}"]`).tap();
  else if (a.kind === 'route') await page.locator(`[data-route="${a.id}"]`).tap();
  else await page.locator('[data-action=end-turn]').tap();
}
for (const style of [0, 1, 2])
  test(`folio ${style + 1} completes all twelve trails through real touch`, async ({
    page,
  }, info) => {
    // Each tap now also compares the complete saved state against the independent rules.
    // The WPE software renderer needs extra wall time for 100+ real touches at DPR 2.
    test.setTimeout(info.project.name === 'webkit' ? 300000 : 120000);
    await page.addInitScript(
      (style) =>
        localStorage.setItem(
          'bramble-atlas-profile',
          JSON.stringify({
            version: 5,
            run: null,
            settings: { music: false, sfx: false, reducedMotion: true },
            wins: 0,
            best: 0,
            // These are the three victorious seeds exercised by rules.test.ts.
            volumes: [2, 1, 0][style],
            bestScore: 0,
          }),
        ),
      style,
    );
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.locator('.style-choice button').nth(style).tap();
    await page.getByTestId('new-game').tap();
    const guardians = new Set<string>();
    for (let n = 0; n < 600; n++) {
      const r = await read(page);
      if (['won', 'lost'].includes(r.phase)) break;
      if (boss(r)) guardians.add(bossPattern(r));
      await act(page, r);
      expect(await read(page)).toEqual(policy(r));
    }
    const r = await read(page);
    expect(r.phase).toBe('won');
    expect(r.specimens).toBe(ENCOUNTERS);
    expect(guardians.size).toBe(4);
    expect(r.blooms).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await page.screenshot({ path: `evidence/${info.project.name}-folio-${style + 1}-won.png` });
  });
test('visual first move, hold preview, Bloom, near-miss and immediate retry', async ({
  page,
}, info) => {
  // Allow for the six full-size evidence captures on the software WebKit renderer.
  if (info.project.name === 'webkit') test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.screenshot({ path: `evidence/${info.project.name}-title.png` });
  if (info.project.name === 'chromium') await page.screenshot({ path: 'evidence/title.png' });
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('ghost-gesture')).toBeVisible();
  await expect(page.locator('[data-card=fern]')).toHaveClass(/beckon/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `evidence/${info.project.name}-onboarding.png` });
  if (info.project.name === 'chromium') await page.screenshot({ path: 'evidence/onboarding.png' });
  const before = await read(page);
  const fern = page.locator('[data-card=fern]').first();
  const box = (await fern.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(fern).toHaveAttribute('data-previewing', 'true');
  await expect(page.getByTestId('ghost-gesture')).toHaveCount(0);
  expect(await read(page)).toEqual(before);
  await expect(page.locator('.travel-meter strong')).toHaveText('3');
  await expect(page.locator('.light-meter strong')).toHaveText('2');
  await page.screenshot({ path: `evidence/${info.project.name}-held-preview.png` });
  await page.mouse.move(2, 2);
  await page.mouse.up();
  expect(await read(page)).toEqual(before);
  await fern.tap();
  await page.locator('[data-card=briar]').first().tap();
  const elm = page.locator('[data-card=elm]').first(),
    eb = (await elm.boundingBox())!;
  await page.mouse.move(eb.x + eb.width / 2, eb.y + eb.height / 2);
  await page.mouse.down();
  await expect(page.locator('.weave')).toHaveClass(/will-bloom/);
  await page.mouse.up();
  const bloom = await read(page);
  expect(bloom.blooms).toBe(1);
  expect(bloom.guard).toBe(12);
  expect(bloom.energy).toBe(1);
  expect(bloom.foe).toBe(10);
  await page.screenshot({ path: `evidence/${info.project.name}-gameplay.png` });
  if (info.project.name === 'chromium') await page.screenshot({ path: 'evidence/gameplay.png' });
  // Deliberate poor finishing: spend the last light, then let dusk close a nearly-cleared trail.
  const next = await read(page);
  const strike = next.hand.find((id) => ['briar', 'comet', 'rowan'].includes(id));
  if (strike) await page.locator(`[data-card="${strike}"]`).first().tap();
  for (let n = 0; n < 6 && (await read(page)).phase === 'battle'; n++)
    await page.locator('[data-action=end-turn]').tap();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  const lost = await read(page);
  expect(lost.phase).toBe('lost');
  await expect(page.getByTestId('restart')).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-gameover.png` });
  if (info.project.name === 'chromium') await page.screenshot({ path: 'evidence/gameover.png' });
  // Measure handler-to-next-paint in the page, excluding the automation transport latency.
  await page.evaluate(() => {
    const b = document.querySelector('[data-testid=restart]')!;
    b.addEventListener(
      'pointerup',
      () => {
        (window as any).retryStart = performance.now();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            (window as any).retryMs = performance.now() - (window as any).retryStart;
          }),
        );
      },
      { once: true },
    );
  });
  await page.getByTestId('restart').tap();
  await expect(page.locator('[data-card=fern]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).retryMs)).toBeGreaterThan(0);
  const retryMs = await page.evaluate(() => (window as any).retryMs);
  expect(retryMs).toBeLessThan(300);
  const retried = await read(page);
  expect(retried.phase).toBe('battle');
  expect(retried.encounter).toBe(lost.encounter);
  expect(retried.spirit).toBe(32);
  expect(retried.hand).toEqual(before.hand);
  expect(retried.score).toBe(0);
  expect(errors).toEqual([]);
  await writeFile(
    `evidence/${info.project.name}-touch-timing.json`,
    JSON.stringify(
      {
        viewport: [440, 956],
        touch: true,
        retryToPaintMs: retryMs,
        note: 'Desktop mobile emulation; not physical iPhone timing.',
      },
      null,
      2,
    ),
  );
});
