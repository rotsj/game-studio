import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { STAGES, solve } from '../src/rules';

for (const width of [320, 440])
  test(`portrait ${width} has readable states and responsive touch controls`, async ({
    page,
  }, info) => {
    const height = width === 320 ? 640 : 956;
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const capture = (state: string) =>
      page.screenshot({
        path: `evidence/${info.project.name}-${width}-${state}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    await page.goto('/');
    await capture('menu');
    await page.locator('[data-a=new]').tap();
    await capture('onboarding');
    const boxes = await page
      .locator('button')
      .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
    expect(boxes.every((b) => b.width >= 44 && b.height >= 44 && b.bottom <= height)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await capture('graph');
    const start = Date.now();
    await page.locator('[data-a=pause]').tap();
    await expect(page.getByText('TRAIN HELD', { exact: true })).toBeVisible();
    const tapToPauseMs = Date.now() - start;
    writeFileSync(
      `evidence/${info.project.name}-${width}-latency.json`,
      JSON.stringify({ tapToPauseMs }),
    );
    expect(tapToPauseMs).toBeLessThan(1500);
    await page.locator('[data-a=resume]').tap();
    for (const a of solve(STAGES[0]))
      await page
        .locator(
          a.kind === 'toggle'
            ? `[data-l="${a.lever}"]`
            : a.kind === 'dispatch'
              ? '.actions [data-a=dispatch]'
              : `[data-a=${a.kind}]`,
        )
        .tap();
    await expect(page.getByText('ROUTE COMPLETE')).toBeVisible();
    await capture('victory');
    await page.locator('[data-a=claim]').tap();
    await page.locator('[data-a=pause]').tap();
    await page.locator('[data-a=home]').tap();
    await page.locator('[data-a=map]').tap();
    await capture('progress');
    await page.locator('[data-a=home]').tap();
    await page.locator('[data-a=settings]').tap();
    await capture('settings');
    expect(errors).toEqual([]);
  });

test('corrupted storage recovers to a playable session', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('junction-bloom-save', '{broken'));
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  await expect(page.locator('.rail')).toBeVisible();
});

test('unsupported save and denied storage still allow an ephemeral session', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('junction-bloom-save', JSON.stringify({ v: 999 })),
  );
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  await expect(page.locator('.rail')).toBeVisible();
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('denied');
      },
    }),
  );
  await page.goto('/');
  await page.locator('[data-a=endless]').tap();
  await expect(page.locator('.rail')).toBeVisible();
});
