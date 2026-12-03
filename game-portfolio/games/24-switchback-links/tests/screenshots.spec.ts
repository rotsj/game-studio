import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { HOLES, legalPlan } from '../src/rules';

test.use({ viewport: { width: 440, height: 956 }, hasTouch: true });

async function settleShot(page: Page, frames: number) {
  await page.clock.runFor(((frames + 4) * 1000) / 60);
  let state = await page.evaluate(() =>
    (
      window as unknown as {
        __switchbackSnapshot: () => {
          ball?: { resting: boolean; wet: boolean; holed: boolean };
        };
      }
    ).__switchbackSnapshot(),
  );
  for (
    let n = 0;
    n < 200 && !(state.ball?.resting || state.ball?.wet || state.ball?.holed);
    n++
  ) {
    await page.clock.runFor(100);
    state = await page.evaluate(() =>
      (
        window as unknown as {
          __switchbackSnapshot: () => {
            ball?: { resting: boolean; wet: boolean; holed: boolean };
          };
        }
      ).__switchbackSnapshot(),
    );
  }
  expect(state.ball?.resting || state.ball?.wet || state.ball?.holed).toBe(true);
}

test('capture mobile overhaul screenshots 01-title through 04-gameover', async ({ page }) => {
  mkdirSync('screenshots', { recursive: true });
  const time = new Date('2026-12-03T12:00:00Z');
  await page.clock.install({ time });
  await page.clock.pauseAt(time);

  // 1. Title screen
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'START COURSE' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // 2. Frame-1 zero-text onboarding (pulsing ring + ghost hand)
  await page.locator('[data-a=new]').tap();
  await expect(page.getByTestId('course')).toBeVisible();
  await page.clock.runFor(450);
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // 3. Gameplay: sink Hole 1 for streak, then show live trajectory preview on Hole 2
  const box1 = (await page.getByTestId('course').boundingBox())!;
  const plan1 = legalPlan(HOLES[0], ['draw', 'punch', 'bank'], false, 4);
  expect(plan1.won).toBe(true);
  for (const step of plan1.shots) {
    const snap = await page.evaluate(() =>
      (window as unknown as { __switchbackSnapshot: () => { ball?: { x: number; y: number } } }).__switchbackSnapshot(),
    );
    const bx = snap.ball?.x ?? HOLES[0].tee;
    const by = snap.ball?.y ?? HOLES[0].teeY;
    const sx = box1.x + (bx / 320) * box1.width;
    const sy = box1.y + (by / 430) * box1.height;
    const d = step.power * 130;
    await page.locator(`[data-tech="${step.tech}"]`).tap();
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(
      sx - ((Math.sin(step.angle) * d) / 320) * box1.width,
      sy + ((Math.cos(step.angle) * d) / 430) * box1.height,
      { steps: 4 },
    );
    await page.mouse.up();
    await settleShot(page, step.frames);
  }
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('[data-a=bank]').tap();

  // On Hole 2, pull back to show live simulated trajectory preview + streak x1/x2
  const box2 = (await page.getByTestId('course').boundingBox())!;
  const sx2 = box2.x + (HOLES[1].tee / 320) * box2.width;
  const sy2 = box2.y + (HOLES[1].teeY / 430) * box2.height;
  await page.mouse.move(sx2, sy2);
  await page.mouse.down();
  await page.mouse.move(sx2 - 22, sy2 + 88, { steps: 5 });
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });
  await page.mouse.up();
  await page.clock.runFor(2500);

  // 4. Game Over (exhaust stroke budget on Hole 2)
  for (let i = 0; i < 10; i++) {
    const state = await page.evaluate(() =>
      (window as unknown as {
        __switchbackSnapshot: () => {
          busted: boolean;
          ball?: { x: number; y: number; resting: boolean; wet: boolean; holed: boolean };
        };
      }).__switchbackSnapshot(),
    );
    if (state.busted) break;
    if (state.ball?.wet) {
      await page.locator('[data-a=retry]').tap();
      continue;
    }
    const bx = state.ball?.x ?? HOLES[1].tee;
    const by = state.ball?.y ?? HOLES[1].teeY;
    const sx = box2.x + (bx / 320) * box2.width;
    const sy = box2.y + (by / 430) * box2.height;
    await page.locator('[data-tech="punch"]').tap();
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx, sy + 24, { steps: 3 });
    await page.mouse.up();
    await page.clock.runFor(2500);
  }
  await expect(page.getByRole('dialog', { name: 'Hole Failed' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
