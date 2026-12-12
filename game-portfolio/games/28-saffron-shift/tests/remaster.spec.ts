import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { act, create, isOpen, legalActions, RECIPES } from '../src/rules';
import { openKitchen, restore, rush, saveWith } from './helpers/service';
import { game, snap } from './helpers/browser';

const original = JSON.parse(readFileSync('tests/fixtures/original-service.json', 'utf8'));
test('the original checkpoint and next plated order reproduce the complete career save', async ({
  page,
}) => {
  await restore(page, original.storage);
  await page.locator('[data-a=continue]').click();
  expect(await game(page)).toEqual(JSON.parse(original.storage['saffron-shift-save']).active.game);
  await page.locator('[data-kitchen=' + original.station + ']').click();
  expect((await snap(page)).save).toEqual(original.after);
});

test('First Service accepts the indicated oven, leaves career alone, idles and cancels a drag', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-a=new]').click();
  const before = await game(page);
  await page.locator('.cook-btn[data-kitchen=oven]').click();
  expect(await game(page)).toEqual(act(before, { type: 'start', order: 0 }));
  expect((await snap(page)).save.active).toBeUndefined();
  const grill = page.locator('.cook-btn[data-kitchen=grill]');
  const box = (await grill.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 13);
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.locator('[data-order]').first().dispatchEvent('pointercancel');
  await page.waitForTimeout(120);
  expect((await game(page)).turn).toBe(1);
  await grill.click();
  expect((await game(page)).jobs.grill).toBeTruthy();
  expect((await game(page)).jobs.oven).toBeTruthy();
  await page.locator('[data-a=pause]').click();
  await expect(page.locator('[data-a=resume]')).toBeFocused();
  await page.locator('[data-a=resume]').press('Enter');
  await expect(page.locator('[data-a=pause]')).toBeFocused();
});

test('12-ticket VIP service preserves live cookware, denies an early serve and shows its plate number', async ({
  page,
}, info) => {
  const { g, vip, blocked } = rush();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openKitchen(page, g);
  await page.locator('[data-kitchen=' + blocked.station + ']').evaluate((n) => n.click());
  expect(await game(page)).toEqual(g);
  await expect(page.locator('.pass-status[role=status]')).toContainText('Serve VIP Nº');
  await expect(page.locator('[data-key=station-' + vip.station + '] .st-copy')).toContainText(
    'VIP',
  );
  await expect(page.locator('.occupied')).toHaveCount(3);
  expect(
    await page
      .locator('.steam')
      .evaluateAll((els) => els.every((el) => getComputedStyle(el).animationName === 'none')),
  ).toBe(true);
  await page.screenshot({
    path: 'evidence/priority-' + info.project.name + '.png',
    animations: 'disabled',
  });
  const pacing = await page.evaluate(async () => {
    const frames: number[] = [],
      nextPaint: number[] = [];
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-order]')];
    let last = performance.now(),
      input = 0;
    for (let i = 0; i < 125; i++) {
      await new Promise<void>((done) => requestAnimationFrame(() => done()));
      const now = performance.now();
      if (i > 4) frames.push(now - last);
      if (input) {
        nextPaint.push(now - input);
        input = 0;
      }
      last = now;
      if (i % 4 === 0) {
        input = performance.now();
        buttons[(i / 4) % buttons.length].click();
      }
    }
    const stats = (values: number[]) => {
      values.sort((a, b) => a - b);
      return {
        n: values.length,
        median: values[Math.floor(values.length / 2)],
        p95: values[Math.ceil(values.length * 0.95) - 1],
        max: values[values.length - 1],
      };
    };
    return {
      frames: stats(frames),
      ticketToNextFrame: stats(nextPaint),
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
    };
  });
  writeFileSync('evidence/frames-' + info.project.name + '.json', JSON.stringify(pacing, null, 2));
  await page.locator('[data-kitchen=' + vip.station + ']').click();
  expect(await game(page)).toEqual(act(g, { type: 'serve', station: vip.station! }));
});

test('arriving guests preserve the scrolled rail, focused duplicate and native station button identities', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  let g = create(8, 1);
  while (g.turn < 8) g = act(g, { type: 'wait' });
  await openKitchen(page, g);
  const dup = g.orders.find(
    (o) =>
      o.state === 'waiting' &&
      g.orders.some((other) => other.id < o.id && other.recipe === o.recipe),
  )!;
  const ticket = page.locator('[data-order="' + dup.id + '"]');
  await ticket.click();
  await ticket.focus();
  const old = await page.evaluate(() => {
    const rail = document.querySelector('.tickets')!;
    rail.scrollLeft = 125;
    Object.assign(window, {
      stationBefore: document.querySelector('[data-kitchen=pot]'),
      focusedBefore: document.activeElement,
    });
    return rail.scrollLeft;
  });
  await page.locator('[data-a=wait]').evaluate((b) => b.click());
  expect(await game(page)).toEqual(act(g, { type: 'wait' }));
  const same = await page.evaluate(() => ({
    scroll: document.querySelector('.tickets')!.scrollLeft,
    focus: document.activeElement === (window as any).focusedBefore,
    station: document.querySelector('[data-kitchen=pot]') === (window as any).stationBefore,
  }));
  expect(same).toEqual({ scroll: old, focus: true, station: true });
});

test('backup fires once, an allergy requires cleaning, and the third failure files every missed order', async ({
  page,
}, info) => {
  let g = create(33, 8, ['backup']);
  while (g.turn < 12) {
    const target = legalActions(g).find(
      (a) =>
        a.type === 'start' &&
        !isOpen({ ...g, loadout: [] }, RECIPES[g.orders[a.order].recipe].station),
    );
    if (target && target.type === 'start') {
      await openKitchen(page, g);
      await page.locator('[data-order="' + target.order + '"]').click();
      await page.locator('.cook-btn').click();
      expect(await game(page)).toEqual(act(g, target));
      await expect(page.locator('.pass-status[role=status]')).toContainText('Backup burner used');
      break;
    }
    g = act(g, { type: 'wait' });
  }
  expect((await game(page)).backupUsed).toBe(true);
  const allergy = create(25, 45);
  const order = allergy.orders[0];
  const st = RECIPES[order.recipe].station;
  allergy.dirty[st] = true;
  await openKitchen(page, allergy);
  await page.locator('[data-kitchen=' + st + ']').evaluate((b) => b.click());
  await expect(page.locator('.pass-status[role=status]')).toContainText('Clean this station first');
  expect(await game(page)).toEqual(allergy);
  await page.locator('[data-clean=' + st + ']').click();
  await page.locator('[data-kitchen=' + st + ']').click();
  while ((await game(page)).status === 'playing') await page.locator('[data-a=wait]').click();
  const end = await game(page);
  expect(end.lives).toBe(0);
  await expect(page.locator('.bill li')).toHaveCount(end.failed);
  await page.screenshot({
    path: 'evidence/missed-' + info.project.name + '.png',
    animations: 'disabled',
  });
});

test('short phone keeps training handoff, specific scrub and every pass control within reach', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await page.locator('[data-a=new]').click();
  await page.locator('[data-kitchen=oven]').click();
  await page.locator('[data-kitchen=grill]').click();
  await page.locator('[data-a=wait]').click();
  await page.locator('[data-pass=serve]').click();
  const bounds = await page
    .locator('.station-buttons button,.pass-bar button,.graduate')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(
    bounds.every(
      (b) => b.width >= 44 && b.height >= 44 && b.bottom <= 568 && b.left >= 0 && b.right <= 320,
    ),
  ).toBe(true);
  await page.locator('[data-a=graduate]').click();
  expect((await game(page)).turn).toBe(0);
});

test('last safe beat is visible without motion and the burned plate keeps its ticket identity', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let g = rush().g;
  while (!Object.values(g.jobs).some((j) => j && j.burnAt - g.turn === 1))
    g = act(g, { type: 'wait' });
  await openKitchen(page, g);
  const atRisk = page.locator('.station.risk').first();
  await expect(atRisk.locator('.clock')).toContainText('1B to burn');
  await page.addStyleTag({ content: 'html { filter: grayscale(1) }' });
  await page.screenshot({
    path: 'evidence/last-call-' + info.project.name + '.png',
    animations: 'disabled',
  });
  await page.locator('[data-a=wait]').click();
  expect(await game(page)).toEqual(act(g, { type: 'wait' }));
  const burned = Object.values(g.jobs).filter((j) => j && j.burnAt === g.turn + 1);
  await expect(page.locator('.cut-scorch')).toHaveCount(burned.length);
  for (const j of burned)
    await expect(
      page
        .locator('.st-copy')
        .filter({ hasText: 'Lost Nº ' + String(j!.order + 1).padStart(2, '0') }),
    ).toContainText(RECIPES[g.orders[j!.order].recipe].name);
  await expect(page.locator('.pass-status')).toContainText('burned');
});

test('kitchen kit displays the two equipped items and the career snapshots them', async ({
  page,
}) => {
  const save = saveWith(create(1, 1));
  Object.assign(save, {
    owned: ['warming', 'bell', 'sharp', 'backup'],
    equipped: ['warming', 'sharp'],
  });
  await restore(page, { 'saffron-shift-save': JSON.stringify(save) });
  await page.locator('[data-nav=gear]').click();
  await expect(page.locator('.kit-slots b')).toHaveText(['Warming Lamp', 'Chef’s Knife']);
  await page.locator('[data-gear=warming]').click();
  await page.locator('[data-gear=backup]').click();
  await expect(page.locator('.kit-slots b')).toHaveText(['Chef’s Knife', 'Backup Burner']);
  await page.locator('[data-nav=home]').click();
  await page.locator('[data-nav=map]').click();
  await page.locator('[data-shift="0"]').click();
  expect((await game(page)).loadout).toEqual(['sharp', 'backup']);
});
