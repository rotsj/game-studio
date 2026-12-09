import { test, expect, type Page, type CDPSession } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { courses, gateX, requiredGates, requiredRoutes, type Race } from '../src/rules';
const state = (page: Page) =>
  page.locator('#world').evaluate((el) => JSON.parse((el as HTMLElement).dataset.race!) as Race);
async function touchDriver(page: Page, chromium: boolean) {
  const box = (await page.locator('#rudder').boundingBox())!;
  let cdp: CDPSession | undefined,
    started = false,
    surging = false;
  const surge = (await page.getByLabel('Hold to surge').boundingBox())!;
  let current = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
  const finger = { x: surge.x + surge.width / 2, y: surge.y + surge.height / 2, id: 2 };
  if (chromium) cdp = await page.context().newCDPSession(page);
  return {
    async move(target: number) {
      const x = box.x + box.width * (target / 3.3 + 0.5),
        y = box.y + box.height / 2;
      current = { x, y, id: 1 };
      if (cdp)
        await cdp.send('Input.dispatchTouchEvent', {
          type: started ? 'touchMove' : 'touchStart',
          touchPoints: surging ? [current, finger] : [current],
        });
      else {
        await page.mouse.move(x, y);
        if (!started) await page.mouse.down();
      }
      started = true;
    },
    async surge(on: boolean) {
      if (on === surging) return;
      if (cdp)
        await cdp.send('Input.dispatchTouchEvent', {
          type: on ? 'touchStart' : 'touchEnd',
          touchPoints: on ? [current, finger] : [current],
        });
      else {
        await page.getByLabel('Hold to surge').focus();
        if (on) await page.keyboard.down(' ');
        else await page.keyboard.up(' ');
      }
      surging = on;
    },
    async release() {
      if (!cdp && surging) await page.keyboard.up(' ');
      if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
      } else await page.mouse.up();
    },
  };
}
test('zero-text onboarding, real touch chain, surge, earned loss and immediate retry', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await mkdir('evidence', { recursive: true });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.addInitScript(() => {
    const w = window as unknown as { toneHz: number[]; audioResumes: number };
    w.toneHz = [];
    w.audioResumes = 0;
    const resume = AudioContext.prototype.resume,
      create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.resume = function () {
      w.audioResumes++;
      return resume.call(this);
    };
    AudioContext.prototype.createOscillator = function () {
      const osc = create.call(this),
        start = osc.start.bind(osc);
      osc.start = (time?: number) => {
        w.toneHz.push(osc.frequency.value);
        start(time);
      };
      return osc;
    };
  });
  await page.goto('/');
  const shot = (name: string) =>
    page.screenshot({
      path: `evidence/${info.project.name === 'chromium' ? '' : 'webkit-'}${name}.png`,
    });
  await shot('title');
  await page.getByTestId('new-game').tap();
  await page.clock.runFor(500);
  await shot('onboarding');
  expect((await state(page)).time).toBe(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const driver = await touchDriver(page, info.project.name === 'chromium');
  await driver.move(0);
  await expect(page.locator('.ghost-gesture')).toHaveCount(0);
  await expect(page.locator('#rudder')).toHaveClass(/held/);
  await page.clock.runFor(100);
  const transform = await page
    .locator('.rudder-grip')
    .evaluate((el) => getComputedStyle(el).transform);
  const matrix = transform
    .match(/matrix\(([^)]+)\)/)![1]
    .split(',')
    .map(Number);
  expect(Math.hypot(matrix[0], matrix[1])).toBeCloseTo(1.06, 2);
  await expect(page.locator('#world canvas')).toHaveAttribute(
    'data-preview',
    /ahead|clear|miss|hit/,
  );
  await driver.move(1.65);
  const grip = (await page.locator('.rudder-grip').boundingBox())!;
  const track = (await page.locator('#rudder').boundingBox())!;
  expect(grip.x + grip.width).toBeLessThanOrEqual(track.x + track.width);
  for (let i = 0; i < 100; i++) {
    const r = await state(page);
    if (r.combo >= 3) break;
    await driver.move(gateX(r, courses[0].gates[r.nextGate]));
    await page.clock.runFor(200);
  }
  const chain = await state(page);
  expect(chain.combo).toBeGreaterThanOrEqual(3);
  expect(chain.charge).toBeGreaterThan(0);
  const sound = await page.evaluate(() => ({
    hz: (window as unknown as { toneHz: number[] }).toneHz.filter((hz) => hz >= 440),
    resumes: (window as unknown as { audioResumes: number }).audioResumes,
  }));
  expect(sound.resumes).toBeGreaterThan(0);
  expect(sound.hz.length).toBeGreaterThanOrEqual(3);
  expect(sound.hz[1] / sound.hz[0]).toBeCloseTo(2 ** (1 / 12), 4);
  expect(sound.hz[2] / sound.hz[1]).toBeCloseTo(2 ** (1 / 12), 4);
  await shot('gameplay');
  await driver.surge(true);
  await page.clock.runFor(500);
  expect((await state(page)).boosting).toBe(true);
  expect((await state(page)).charge).toBeLessThan(chain.charge);
  await driver.release();
  // Deliberately abandon the line: qualification must reject the remaining missed gates.
  await page.clock.runFor(70000);
  await expect(page.getByTestId('restart')).toBeVisible();
  expect((await state(page)).status).toBe('loss');
  await shot('gameover');
  await page.evaluate(() => {
    const w = window as unknown as { retryStart: number; retryPaint: number };
    document.querySelector('[data-testid=restart]')!.addEventListener(
      'pointerup',
      () => {
        w.retryStart = performance.now();
        requestAnimationFrame(() => {
          w.retryPaint = performance.now() - w.retryStart;
        });
      },
      { once: true },
    );
  });
  const retryWallStart = performance.now();
  await page.getByTestId('restart').tap();
  await page.clock.runFor(20);
  const retryWallMs = performance.now() - retryWallStart;
  // Host scheduling and Playwright transport are diagnostic only. The in-page
  // pointerup-to-frame assertion below measures the game response.
  expect((await state(page)).time).toBe(0);
  await expect(page.locator('.race')).toHaveClass(/ready/);
  const retryMs = await page.evaluate(
    () => (window as unknown as { retryPaint: number }).retryPaint,
  );
  expect(retryMs).toBeLessThan(300);
  await writeFile(
    `evidence/${info.project.name}-interaction.json`,
    JSON.stringify(
      {
        viewport: [440, 956],
        touchEnabled: true,
        chain: chain.combo,
        charge: chain.charge,
        retryPaintMs: retryMs,
        retryWallMs: Math.round(retryWallMs * 10) / 10,
        clock: 'Playwright controlled clock; first animation frame after pointerup',
      },
      null,
      2,
    ),
  );
});
test('early, fork and final rapids heats complete through actual helm input', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.addInitScript(() =>
    localStorage.setItem(
      'countercurrent-save',
      JSON.stringify({
        version: 4,
        race: null,
        unlocked: 17,
        medals: Array(18).fill(0),
        best: Array(18).fill(0),
        scores: Array(18).fill(0),
        settings: { music: false, sfx: false, reducedMotion: true },
        selectedHull: 'bulwark',
        runs: 0,
      }),
    ),
  );
  await page.goto('/');
  for (const course of [0, 7, 17]) {
    await page.getByLabel('Choose heat').tap();
    await page.locator(`[data-course="${course}"]`).tap();
    await page.getByTestId('new-game').tap();
    const driver = await touchDriver(page, info.project.name === 'chromium');
    for (let i = 0; i < 350; i++) {
      const r = await state(page);
      if (r.status !== 'race') break;
      const gate = courses[course].gates[r.nextGate];
      await driver.move(gate ? gateX(r, gate) : 0);
      await driver.surge(r.charge >= 35);
      await page.clock.runFor(200);
    }
    await driver.release();
    const r = await state(page);
    expect(r.status, JSON.stringify(r)).toBe('win');
    expect(r.gates).toBeGreaterThanOrEqual(requiredGates(courses[course]));
    expect(r.routeHits).toBeGreaterThanOrEqual(requiredRoutes(courses[course]));
    await page.screenshot({ path: `evidence/${info.project.name}-complete-${course + 1}.png` });
    await page.locator('.dialog [data-action=menu]').tap();
  }
});
