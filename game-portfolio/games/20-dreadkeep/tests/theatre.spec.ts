import { expect, test, type Page } from '@playwright/test';
import { createRun, freshCareer, place, release, step, type Run } from '../src/rules';
import { writeFile } from 'node:fs/promises';
const read = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __dreadkeep: { state: () => Run } }).__dreadkeep.state(),
  );

async function selectBackend(page: Page, canvas: boolean) {
  await page.addInitScript((canvas) => {
    // A privacy-filtered driver string still exercises the actual WebGL backend.
    if (!canvas)
      for (const cls of [WebGLRenderingContext, WebGL2RenderingContext]) {
        const get = cls.prototype.getExtension;
        cls.prototype.getExtension = function (id: string) {
          return id === 'WEBGL_debug_renderer_info' ? null : Reflect.apply(get, this, [id]);
        };
      }
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (id: string, options?: unknown) {
      if (/webgl/.test(id)) {
        if (canvas) return null;
        options = { ...(options as object), failIfMajorPerformanceCaveat: false };
      }
      return Reflect.apply(original, this, [id, options]);
    } as typeof original;
  }, canvas);
}
for (const fallback of [false, true])
  test(`320px ${fallback ? 'Canvas' : 'default'} retains placement, cancellation, legacy wave and reduced motion`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await selectBackend(page, fallback);
    await page.goto('/');
    await page.getByTestId('new-game').click();
    await expect(page.locator('canvas[data-ready]')).toHaveAttribute(
      'data-backend',
      fallback ? 'canvas' : 'webgl',
    );
    const target = page.locator('[data-floor="0"][data-x="2"]');
    await target.dispatchEvent('pointerdown');
    await target.dispatchEvent('pointercancel');
    expect((await read(page)).fixtures).toHaveLength(0);
    await page.locator('[data-tool="teeth"]').click();
    await target.press('Enter');
    expect((await read(page)).fixtures[0]).toMatchObject({ id: 'teeth', floor: 0, x: 2 });
    for (const b of await page.locator('.floor-btn').all()) {
      const box = await b.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(48);
      expect(box!.width).toBeGreaterThanOrEqual(48);
    }
    expect(
      await page.getByTestId('game-board').evaluate((e) => e.getBoundingClientRect().width),
    ).toBe(288);
    await page.getByTestId('release').click();
    await expect.poll(() => read(page).then((g) => g.spawn)).toBeGreaterThan(0);
    await page.getByTestId('pause').click();
    const saved = await read(page);
    await page.reload();
    await page.getByTestId('continue').click();
    const restored = await read(page);
    expect(restored.seed).toBe(saved.seed);
    expect(restored.phase).toBe('wave');
    expect(restored.time).toBeGreaterThanOrEqual(saved.time);
    await expect(page.locator('html')).toHaveClass(/reduced-motion/);
  });
for (const fallback of [false, true])
  test(`late rescue party cadence in ${fallback ? 'Canvas' : 'default renderer'}`, async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    await selectBackend(page, fallback);
    const career = freshCareer();
    const game = createRun(career, 89);
    release(game);
    for (let i = 0; i < 170; i++) step(game, 0.1);
    await page.addInitScript(
      ({ career, game }) =>
        localStorage.setItem(
          'dreadkeep-save',
          JSON.stringify({
            version: 1,
            career,
            run: game,
            tutorial: true,
            dailyRecords: {},
            settings: { music: false, sfx: false, reducedMotion: false },
          }),
        ),
      { career, game },
    );
    await page.goto('/');
    await page.getByTestId('continue').click();
    await expect(page.locator('canvas[data-ready]')).toBeVisible();
    await page.screenshot({
      path: `evidence/${info.project.name}-late-${fallback ? 'canvas' : 'default'}.jpg`,
    });
    const timing = await page.evaluate(async () => {
      let prev = 0;
      const frames: number[] = [];
      await new Promise<void>((done) => {
        const sample = (t: number) => {
          if (prev) frames.push(t - prev);
          prev = t;
          if (frames.length === 120) done();
          else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      frames.sort((a, b) => a - b);
      return { median: frames[60], p95: frames[114], samples: frames.length };
    });
    await writeFile(
      `evidence/${info.project.name}-late-${fallback ? 'canvas' : 'default'}.json`,
      JSON.stringify({ heroes: (await read(page)).heroes.length, ...timing }),
    );
    expect(timing.samples).toBe(120);
  });
for (const recovery of [0, 1])
  test(`intercepting carrier with ${recovery} prior recoveries shows the resolved binding`, async ({
    page,
  }) => {
    const career = freshCareer(),
      g = createRun(career);
    place(g, 'teeth', 0, 2);
    release(g);
    for (let i = 0; i < 4; i++) step(g, 0.1);
    const hero = g.heroes[0];
    hero.carrier = true;
    hero.floor = 0;
    hero.x = 4.7;
    hero.hp = 1;
    g.captive = 'carried';
    g.crown = false;
    g.recoveries = recovery;
    await page.addInitScript(
      ({ career, g }) =>
        localStorage.setItem(
          'dreadkeep-save',
          JSON.stringify({
            version: 1,
            career,
            run: g,
            tutorial: true,
            dailyRecords: {},
            settings: { music: false, sfx: false, reducedMotion: true },
          }),
        ),
      { career, g },
    );
    await page.goto('/');
    await page.getByTestId('continue').click();
    await expect(page.locator('#captive')).toHaveText('RESCUE!');
    await page.locator('[data-tool="meteor"]').click();
    await page.locator('[data-floor-trigger="0"]').click();
    if (recovery) {
      await expect(page.getByTestId('result')).toContainText('FINAL BINDING BROKEN');
    } else {
      await expect(page.locator('#captive')).toHaveText('Last seal');
    }
  });
