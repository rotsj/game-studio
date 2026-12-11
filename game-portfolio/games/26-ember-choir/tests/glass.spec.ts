import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { STAGES, validChain } from '../src/rules';
import { fresh, type Save } from '../src/session';
import { makeRun } from '../src/sim/kernel';
import { choose } from './helpers/policy';

const state = (p: Page) =>
  p.evaluate(
    () => (window as unknown as { __choir: { state: () => { save: Save } } }).__choir.state().save,
  );
test('legacy pending phrase produces every original cell, counter and next unlock', async ({
  page,
}) => {
  const fixture = JSON.parse(await readFile(resolve('tests/fixtures/legacy.json'), 'utf8'));
  await page.addInitScript((f) => {
    localStorage.setItem('ember-choir-save', JSON.stringify(f.save));
    localStorage.setItem('ember-choir-kernel-v1', f.kernel);
  }, fixture);
  await page.goto('/');
  await page.locator('[data-a=continue]').tap();
  expect((await state(page)).active).toEqual(fixture.save.active);
  await page.locator('[data-a=commit]').tap();
  expect(await state(page)).toEqual(fixture.next);
  await page.locator('[data-a=claim]').tap();
  expect(await state(page)).toEqual(fixture.claimed);
});

test('drag starts with the pressed cell, lift keeps the path, rejection and cancel cost no turn', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('[data-a=new]').tap();
  await expect(page.locator('.board')).toHaveClass(/baked/);
  const a = (await state(page)).active!;
  const path = choose(STAGES[0], a.cells, a.objectives, 0, a.loadout);
  const center = async (i: number) => {
    const b = (await page.locator(`[data-cell="${i}"]`).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const p0 = await center(path[0]),
    p1 = await center(path[1]);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.up();
  expect((await state(page)).active?.path).toEqual(path.slice(0, 2));
  const invalid = a.cells.findIndex(
    (c, i) => c && !path.includes(i) && !validChain(a.cells, [...path.slice(0, 2), i]),
  );
  await page.locator(`[data-cell="${invalid}"]`).tap();
  expect((await state(page)).active?.path).toEqual(path.slice(0, 2));
  await expect(page.locator('.chain-preview')).toContainText('adjacent');
  await page.locator('[data-a=undo]').tap();
  const target = page.locator(`[data-cell="${path[1]}"]`);
  await target.evaluate((n) =>
    n.addEventListener(
      'pointerdown',
      (e) => {
        n.setAttribute('data-test-pointer', String((e as PointerEvent).pointerId));
      },
      { once: true },
    ),
  );
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.down();
  await target.dispatchEvent('pointercancel', {
    pointerId: Number(await target.getAttribute('data-test-pointer')),
    isPrimary: true,
  });
  await page.mouse.up();
  expect((await state(page)).active).toMatchObject({ path: [path[0]], turns: 0 });
  await page.locator('[data-a=pause]').tap();
  await page.locator('[data-a=resume]').tap();
  await target.focus();
  await page.keyboard.press('Enter');
  await page.evaluate(() => {
    const w = window as unknown as { probe: Element | null };
    w.probe = document.querySelector('[data-cell="0"]');
  });
  await page.locator('[data-a=commit]').tap();
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { probe: Element }).probe ===
        document.querySelector('[data-cell="0"]'),
    ),
  ).toBe(true);
});

test('six window mounts, grayscale, saved motion and native-size compositions', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    const seed = sessionStorage.getItem('window');
    if (seed) {
      localStorage.setItem('ember-choir-save', seed);
      sessionStorage.removeItem('window');
    }
  });
  await page.goto('/');
  for (const id of [8, 23, 35, 47, 59, 71]) {
    const save = fresh();
    save.active = makeRun(save, id, 'career', '2026-10-30');
    await page.evaluate((s) => sessionStorage.setItem('window', JSON.stringify(s)), save);
    await page.reload();
    await page.locator('[data-a=continue]').tap();
    const a = save.active,
      p = choose(STAGES[id], a.cells, a.objectives, 0, a.loadout);
    for (const i of p) await page.locator(`[data-cell="${i}"]`).tap();
    await expect(page.locator('.endpoint-count')).toHaveText(String(p.length));
    expect(
      await page
        .locator('.picked .voice')
        .first()
        .evaluate((n) => getComputedStyle(n).animationName),
    ).toBe('none');
    await page.addStyleTag({ content: 'html{filter:grayscale(1)}' });
    await page.screenshot({ path: `evidence/${info.project.name}-${STAGES[id].family}-mono.png` });
    expect(await page.locator('[data-a=commit]').boundingBox()).toMatchObject({
      width: expect.any(Number),
    });
    await page.locator('[data-a=commit]').tap();
    expect((await state(page)).active?.turns).toBe(1);
  }
});

test('the semantic window remains playable without the optional rest plate', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null }),
  );
  await page.goto('/');
  await page.locator('[data-a=new]').tap();
  const a = (await state(page)).active!;
  const p = choose(STAGES[0], a.cells, a.objectives, 0, a.loadout);
  for (const i of p.slice(0, 2)) await page.locator(`[data-cell="${i}"]`).tap();
  await page.locator('[data-a=commit]').tap();
  expect((await state(page)).active?.turns).toBe(1);
  await expect(page.locator('.stationary')).toHaveCount(0);
  await expect(page.locator('.board .voice').first()).toBeVisible();
});
