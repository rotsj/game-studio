import { test, expect, type Page } from '@playwright/test';
import { HOLES, legalPlan, type PlanShot, type Ball, type Technique } from '../src/rules';
import { type SessionSave } from '../src/session';
import { writeFileSync } from 'node:fs';
type Snap = {
  view: string;
  hole: number;
  dailyIndex: number;
  dailyTotal: number;
  clock: number;
  alt: boolean;
  ball?: Ball;
  bag: Technique[];
  save: SessionSave;
};
const snap = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __switchbackSnapshot: () => Snap }).__switchbackSnapshot(),
  );
async function freeze(page: Page) {
  const time = new Date('2026-11-30T12:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(time);
}
async function shoot(page: Page, step: PlanShot) {
  const before = await snap(page),
    h = HOLES[before.hole];
  await page.locator(`[data-tech="${step.tech}"]`).tap();
  const box = (await page.getByTestId('course').boundingBox())!,
    x = before.ball?.x ?? (before.alt ? h.alt.x : h.tee),
    y = before.ball?.y ?? (before.alt ? h.alt.y : h.teeY),
    d = step.power * 130;
  const sx = Math.round(box.x + (x / 320) * box.width),
    sy = Math.round(box.y + (y / 430) * box.height);
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(
    Math.round(sx - ((Math.sin(step.angle) * d) / 320) * box.width),
    Math.round(sy + ((Math.cos(step.angle) * d) / 430) * box.height),
    { steps: 4 },
  );
  await page.mouse.up();
  expect((await snap(page)).ball?.strokes).toBe((before.ball?.strokes ?? 0) + 1);
  await page.clock.runFor(((step.frames + 4) * 1000) / 60);
  let after = await snap(page);
  for (let n = 0; n < 200 && !(after.ball?.holed || after.ball?.wet || after.ball?.resting); n++) {
    await page.clock.runFor(100);
    after = await snap(page);
  }
  expect(
    after.ball?.holed || after.ball?.wet || after.ball?.resting,
    JSON.stringify({ hole: before.hole, step, before, after }),
  ).toBe(true);
  return after;
}
async function win(page: Page, index: number, alt = false) {
  let s = await snap(page);
  for (let n = 0; n < 10 && !s.ball?.holed && !s.ball?.wet; n++) {
    const box = (await page.getByTestId('course').boundingBox())!,
      h = HOLES[index];
    const quantize = (angle: number, power: number, from: Ball | undefined) => {
      const x = from?.x ?? (alt ? h.alt.x : h.tee),
        y = from?.y ?? (alt ? h.alt.y : h.teeY),
        sx = Math.round(box.x + (x / 320) * box.width),
        sy = Math.round(box.y + (y / 430) * box.height),
        ex = Math.round(sx - ((Math.sin(angle) * power * 130) / 320) * box.width),
        ey = Math.round(sy + ((Math.cos(angle) * power * 130) / 430) * box.height),
        dx = ((sx - ex) * 320) / box.width,
        dy = ((ey - sy) * 430) / box.height;
      return { angle: Math.atan2(dx, dy), power: Math.hypot(dx, dy) / 130 };
    };
    const plan = legalPlan(h, s.bag, alt, 7, s.ball, s.clock, quantize);
    expect(plan.won, `reachable current lie on hole ${index}: ${JSON.stringify(s.ball)}`).toBe(
      true,
    );
    s = await shoot(page, plan.shots[0]);
  }
  expect(s.ball?.wet, `hole ${index} must avoid water and bounds`).toBe(false);
  expect(s.ball?.holed, `hole ${index} physically cupped: ${JSON.stringify(s.ball)}`).toBe(true);
  expect(s.ball!.strokes).toBeLessThanOrEqual(10);
  return s;
}
test('all 48 career cups, earned clubs and six alternate terrains through real drag shots', async ({
  page,
}, info) => {
  test.setTimeout(360000);
  await freeze(page);
  await page.goto('/');
  await page.locator('[data-a=new]').tap();
  await page.locator('[data-a=skiplearn]').tap();
  const played = [];
  for (let i = 0; i < 48; i++) {
    const s = await win(page, i);
    played.push({ hole: i, strokes: s.ball!.strokes, clock: s.clock });
    if (i % 8 === 7)
      await page.screenshot({
        path: `evidence/${info.project.name}-family-${Math.floor(i / 8)}-cup.png`,
        fullPage: true,
      });
    await page.locator('[data-a=bank]').tap();
    if (i < 47) expect((await snap(page)).hole).toBe(i + 1);
  }
  await expect(page.getByText('FORTY-EIGHT HOLES COMPLETE')).toBeVisible();
  const career = await snap(page);
  expect(career.save.holes).toHaveLength(48);
  expect(career.save.scores.every((n) => n > 0)).toBe(true);
  expect(career.save.coins).toBeGreaterThanOrEqual(18);
  await page.locator('[data-a=home]').tap();
  await page.locator('[data-a=bag]').tap();
  await page.locator('[data-buy=skip]').tap();
  await page.locator('[data-slot="1"]').tap();
  await page.locator('[data-fit=skip]').tap();
  expect((await snap(page)).save.bag[1]).toBe('skip');
  await page.reload();
  await page.locator('[data-a=bag]').tap();
  expect((await snap(page)).save.unlocked).toContain('skip');
  await page.locator('[data-slot="1"]').tap();
  await page.locator('[data-fit=punch]').tap();
  await page.locator('[data-a=home]').tap();
  await page.locator('[data-a=stats]').tap();
  await page.locator('[data-a=alt]').tap();
  await page.locator('[data-a=home]').tap();
  await page.locator('[data-a=map]').tap();
  for (const index of [0, 8, 16, 24, 32, 40]) {
    await page.locator(`[data-hole="${index}"]`).tap();
    await win(page, index, true);
    await page.locator('[data-a=bank]').tap();
    await page.locator('[data-a=home]').tap();
    await page.locator('[data-a=map]').tap();
  }
  writeFileSync(
    `evidence/${info.project.name}-career.json`,
    JSON.stringify({ played, alternate: [0, 8, 16, 24, 32, 40], saved: (await snap(page)).save }),
  );
});
test('UTC daily banks exactly six physical holes, survives a real failed shot, and leaves career locks intact', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await freeze(page);
  await page.goto('/');
  await page.locator('[data-a=daily]').tap();
  const lost = await shoot(page, { angle: Math.PI, power: 0.9, tech: 'draw', frames: 120 });
  expect(lost.ball?.wet).toBe(true);
  await page.screenshot({ path: `evidence/${info.project.name}-failed-shot.png`, fullPage: true });
  await page.locator('[data-a=retry]').tap();
  let total = 0;
  for (let i = 0; i < 6; i++) {
    const index = (await snap(page)).hole,
      s = await win(page, index);
    total += s.ball!.strokes;
    await page.locator('[data-a=bank]').tap();
  }
  await expect(page.getByRole('heading', { name: 'SCORECARD' })).toBeVisible();
  const final = await snap(page);
  expect(final.view).toBe('daily-result');
  expect(final.save.dailyBest['2026-11-30']).toBe(total);
  expect(final.save.holes).toEqual([0]);
  expect(final.save.medals).toEqual([]);
  expect(final.save.active).toBeUndefined();
  await page.screenshot({
    path: `evidence/${info.project.name}-daily-complete.png`,
    fullPage: true,
  });
});
