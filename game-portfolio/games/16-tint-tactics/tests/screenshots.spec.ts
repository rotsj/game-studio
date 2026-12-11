import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { campaignRoutes as routes } from './routes';

test.use({
  viewport: { width: 440, height: 956 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});

test('captures 440x956 mobile overhaul screenshots across title, onboarding, combo gameplay, and gameover', async ({
  page,
}) => {
  mkdirSync('screenshots', { recursive: true });

  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: 'screenshots/01-title.png' });

  // Frame-1 zero-text onboarding
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await expect(page.getByTestId('onboarding-cue')).toBeVisible();
  await page.screenshot({ path: 'screenshots/02-onboarding.png' });

  // Play optimal moves to trigger a combo and capture mid-game
  const sol = routes[0].solution;
  for (let i = 0; i < sol.length - 1; i++) {
    await page.locator(`[data-dir=${sol[i]}]`).tap();
  }
  await expect(page.getByTestId('onboarding-cue')).toHaveCount(0);
  await expect(page.getByTestId('combo-badge')).toBeVisible();
  await page.waitForTimeout(280);
  await page.screenshot({ path: 'screenshots/03-gameplay.png' });

  // Finish contract to capture gameover/cleared state
  await page.locator(`[data-dir=${sol[sol.length - 1]}]`).tap();
  await expect(page.getByTestId('result')).toBeVisible();
  await page.waitForTimeout(280);
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});

test('opening and dense pigment plates fit the five production viewports', async ({page},info)=>{
  // Five independent navigations and raster captures share one test envelope.
  test.setTimeout(90000);
  for (const [width,height] of [[320,568],[390,844],[440,956],[1280,720],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.goto('/');
    await page.locator('[data-action=book]').click();
    await page.locator('[data-action="contract:47"]').click();
    const dir=await page.locator('[data-dir=right]').boundingBox();
    const undo=await page.locator('[data-action=undo]').boundingBox();
    expect(dir!.height).toBeGreaterThanOrEqual(52);
    expect(undo!.y+undo!.height).toBeLessThanOrEqual(height);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await page.screenshot({path:`evidence/remaster/${info.project.name}-dense-${width}.png`});
  }
});
