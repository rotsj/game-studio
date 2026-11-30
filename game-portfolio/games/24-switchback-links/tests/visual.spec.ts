import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
for (const viewport of [
  { width: 320, height: 640 },
  { width: 440, height: 956 },
])
  test(`portrait UI ${viewport.width}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.screenshot({
      path: `evidence/${info.project.name}-${viewport.width}-menu.png`,
      fullPage: true,
    });
    const buttons = await page
      .locator('button')
      .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
    expect(Math.min(...buttons)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await page.locator('[data-a=new]').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-${viewport.width}-tutorial.png`,
      fullPage: true,
    });
    await page.locator('[data-a=practice]').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-${viewport.width}-play.png`,
      fullPage: true,
    });
    const controls = await page
      .locator('button')
      .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
    expect(
      controls.every((b) => b.height >= 44 && b.width >= 44 && b.bottom <= viewport.height),
    ).toBe(true);
    const metrics = await page.evaluate(
      () =>
        new Promise<{ p95: number; max: number }>((resolve) => {
          let last = performance.now();
          const gaps: number[] = [];
          function frame(now: number) {
            gaps.push(now - last);
            last = now;
            if (gaps.length < 90) requestAnimationFrame(frame);
            else {
              gaps.sort((a, b) => a - b);
              resolve({ p95: gaps[Math.floor(gaps.length * 0.95)], max: Math.max(...gaps) });
            }
          }
          requestAnimationFrame(frame);
        }),
    );
    writeFileSync(
      `evidence/${info.project.name}-${viewport.width}-performance.json`,
      JSON.stringify(metrics),
    );
    expect(metrics.p95).toBeLessThan(150);
    await page.locator('[data-a=home]').tap();
    await page.locator('[data-a=settings]').tap();
    await page.screenshot({
      path: `evidence/${info.project.name}-${viewport.width}-settings.png`,
      fullPage: true,
    });
  });
