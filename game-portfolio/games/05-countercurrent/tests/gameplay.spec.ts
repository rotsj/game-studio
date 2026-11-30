import { test, expect } from '@playwright/test';
import { courses, gateX, requiredGates, requiredRoutes, type Race } from '../src/rules';
test('opening heat rejects the former no-input policy and bank strikes break the hull', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.locator('[data-action=lesson]').click();
  await page.getByTestId('tutorial-start').click();
  await page.clock.runFor(3000);
  await page.screenshot({ path: `evidence/${info.project.name}-active-race.png`, fullPage: true });
  await page.clock.runFor(40000);
  await expect(page.locator('[data-testid=restart]')).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('countercurrent-save')!).race.status),
  ).toBe('loss');
  await page.screenshot({
    path: `evidence/${info.project.name}-no-input-loss.png`,
    fullPage: true,
  });
  await page.getByTestId('restart').click();
  await page
    .locator('[data-action=port]')
    .dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true });
  await page.clock.runFor(20000);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('countercurrent-save')!).race.status),
  ).toBe('loss');
  await page.screenshot({ path: `evidence/${info.project.name}-failure.png`, fullPage: true });
});
test('mid and late heats expose actual hull and helm choices', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'countercurrent-save',
      JSON.stringify({
        version: 3,
        race: null,
        unlocked: 17,
        medals: Array(18).fill(0),
        best: Array(18).fill(0),
        settings: { music: false, sfx: false, reducedMotion: true },
        low: true,
        tutorial: true,
        runs: 0,
      }),
    ),
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  for (const [course, hull] of [
    [7, 'bulwark'],
    [17, 'dart'],
  ] as const) {
    await page.locator(`[data-course="${course}"]`).click();
    await page.locator(`[data-hull="${hull}"]`).click();
    await page.getByTestId('new-game').click();
    await expect(page.getByTestId('game-board')).toBeVisible();
    const helm = await page.locator('[data-action=port]').boundingBox();
    if (!helm) throw new Error('port helm missing');
    await page.mouse.move(helm.x + helm.width / 2, helm.y + helm.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await page.screenshot({
      path: `evidence/${info.project.name}-${courses[course].grammar}-${hull}.png`,
      fullPage: true,
    });
    await page.getByTestId('pause').click();
    await page.locator('[data-action=menu]').click();
  }
  expect(errors).toEqual([]);
});

test('actual helm input completes early, middle, and late course grammars', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.addInitScript(() =>
    localStorage.setItem(
      'countercurrent-save',
      JSON.stringify({
        version: 3,
        race: null,
        unlocked: 17,
        medals: Array(18).fill(0),
        best: Array(18).fill(0),
        settings: { music: false, sfx: false, reducedMotion: true },
        low: true,
        tutorial: true,
        runs: 0,
      }),
    ),
  );
  await page.goto('/');
  for (const course of [0, 7, 17]) {
    await page.locator(`[data-course="${course}"]`).click();
    await page
      .locator(
        `[data-hull="${courses[course].grammar === 'rapids' || course >= 15 ? 'bulwark' : 'drifter'}"]`,
      )
      .click();
    await page.getByTestId('new-game').click();
    const rudder = await page.locator('#rudder').boundingBox();
    if (!rudder) throw new Error('rudder missing');
    await page.mouse.move(rudder.x + rudder.width / 2, rudder.y + rudder.height / 2);
    await page.mouse.down();
    const slice = 500;
    for (let tick = 0; tick < 250; tick++) {
      const race = await page.evaluate(
        () => JSON.parse(localStorage.getItem('countercurrent-save')!).race as Race,
      );
      if (race?.status !== 'race') break;
      // Storage is intentionally throttled in the shipped game; lead the visible course
      // by one second so the real pointer reaches a fork commitment line before it closes.
      const gate =
        courses[course].gates.find((candidate) => candidate.z > race.z + race.speed * 1.1) ??
        courses[course].gates[race.nextGate];
      const target = gate ? gateX(race, gate) : 0;
      await page.mouse.move(
        rudder.x + rudder.width * (target / 3.3 + 0.5),
        rudder.y + rudder.height / 2,
      );
      await page.clock.runFor(slice);
    }
    await page.mouse.up();
    await expect(page.getByRole('heading', { name: 'Clear water.' })).toBeVisible();
    const saved = await page.evaluate(
      () => JSON.parse(localStorage.getItem('countercurrent-save')!).race as Race,
    );
    expect(saved.status).toBe('win');
    expect(saved.gates).toBeGreaterThanOrEqual(requiredGates(courses[course]));
    if (courses[course].grammar === 'fork')
      expect(saved.routeHits).toBeGreaterThanOrEqual(requiredRoutes(courses[course]));
    await page.screenshot({
      path: `evidence/${info.project.name}-complete-${course + 1}-${courses[course].grammar}.png`,
      fullPage: true,
    });
    if (course !== 17) await page.locator('[data-action=menu]').click();
  }
});
