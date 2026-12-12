import { test, expect, type Page } from '@playwright/test';
import { Table, fresh, type Save } from '../src/rules';
import cues from '../src/cues.json' with { type: 'json' };
import { mkdirSync, writeFileSync } from 'node:fs';

const state = (p: Page) =>
  p.evaluate(() => (window as unknown as { __radio: { state: () => Save } }).__radio.state());
async function freeze(p: Page) {
  await p.clock.install({ time: new Date('2026-10-12T11:59:00Z') });
  await p.clock.pauseAt(new Date('2026-10-12T12:00:00Z'));
}
test('a pointer, keyboard activation and simultaneous side presses deliver exactly the corresponding physical impulses', async ({
  page,
}) => {
  await freeze(page);
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  async function check(steps: ('left' | 'right')[], send: () => Promise<unknown>) {
    const previous = await state(page),
      ref = new Table(previous);
    for (const side of steps) ref.flip(side === 'left');
    await send();
    await page.clock.runFor(34);
    const actual = await state(page);
    while (ref.ticks < actual.physics!.ticks) ref.stepPhysics();
    for (const k of ['x', 'y', 'vx', 'vy'] as const)
      expect(actual.physics!.balls[0][k]).toBeCloseTo(ref.snapshot().balls[0][k], 8);
  }
  const left = page.getByRole('button', { name: 'Left flipper' });
  await check(['left'], () => left.tap());
  await expect(left).toBeFocused();
  await check(['left'], () => left.press('Enter'));
  await check(['left', 'right'], async () => {
    const bounds = (await left.boundingBox())!;
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.mouse.down();
    await page.getByRole('button', { name: 'Right flipper' }).tap();
    await page.mouse.up();
  });
});
test('a canceled plunger returns its saved vector and ignores other releases', async ({ page }) => {
  await freeze(page);
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const prior = await state(page),
    c = page.locator('#table'),
    box = (await c.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.65);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.35);
  await expect(page.locator('[data-action=plunger]')).toHaveClass(/pressed/);
  await c.dispatchEvent('pointerup', { pointerId: 823, pointerType: 'touch' });
  await expect(page.locator('[data-action=plunger]')).toHaveClass(/pressed/);
  await c.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse' });
  await page.mouse.up();
  expect((await state(page)).physics).toEqual(prior.physics);
});
test('cabinet sounds and stereo idents decode with valid onset ranges', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  const media = await page.evaluate(async () => {
    const ctx = new AudioContext(),
      durations: Record<string, { duration: number; channels: number; rate: number }> = {};
    for (const key of [
      'mechanics',
      'room-0',
      'room-1',
      ...Array.from({ length: 6 }, (_, i) => 'ident-' + i),
    ]) {
      const response = await fetch('./cabinet/' + key + '.m4a');
      if (!response.ok) throw Error(key);
      const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
      durations[key] = {
        duration: decoded.duration,
        channels: decoded.numberOfChannels,
        rate: decoded.sampleRate,
      };
    }
    await ctx.close();
    return durations;
  });
  for (const [offset, duration] of Object.values(cues))
    expect(offset + duration).toBeLessThanOrEqual(media.mechanics.duration);
  for (const key of Object.keys(media).filter((k) => k !== 'mechanics')) {
    expect(media[key].channels).toBe(2);
    expect(media[key].duration).toBeCloseTo(key.startsWith('room') ? 2 : 12.8, 1);
  }
});
test('two restored carriers, offline family switch, reduced effects and registered field at portrait widths', async ({
  page,
  context,
}, info) => {
  test.setTimeout(90000);
  const old = fresh(41);
  old.unlocked = 41;
  old.active = true;
  old.carrierHits = [1];
  old.lives = 2;
  old.settings = { sfx: false, music: false, reducedMotion: true };
  const t = new Table(old);
  t.aimLaunch(-87, -159);
  t.plunger();
  for (let i = 0; i < 9; i++) t.stepPhysics();
  old.physics = t.snapshot();
  await freeze(page);
  await page.addInitScript((saved) => {
    if (!localStorage.getItem('ricochet-radio-save'))
      localStorage.setItem('ricochet-radio-save', JSON.stringify(saved));
  }, old);
  const violations: string[] = [];
  await page.exposeFunction('recordPolicyViolation', (v: string) => violations.push(v));
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as any).recordPolicyViolation(e.violatedDirective),
    ),
  );
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const url = page.url();
  await page.reload();
  await context.setOffline(true);
  await page.goto(url);
  await page.getByTestId('continue').tap();
  const restored = await state(page);
  expect(restored.lives).toBe(2);
  expect(restored.carrierHits).toEqual([1]);
  expect(restored.physics!.balls).toHaveLength(2);
  for (const [i, b] of restored.physics!.balls.entries())
    for (const k of ['x', 'y', 'vx', 'vy', 'angle', 'av'] as const)
      expect(b[k]).toBeCloseTo(old.physics!.balls[i][k], 10);
  await expect(page.locator('#app')).toHaveClass(/quiet/);
  await expect(page.locator('.lives-pips')).toHaveAccessibleName('2 lives left');
  for (const width of [320, 440]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 956 });
    await page.clock.runFor(100);
    const box = (await page.locator('#table').boundingBox())!;
    expect(Math.abs(box.width / 360 - box.height / 570)).toBeLessThan(0.001);
    for (const selector of [
      '[data-testid=pause]',
      '[data-action=flip-left]',
      '[data-action=flip-right]',
      '[data-action=plunger]',
    ]) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
    }
    const model = new Table(await state(page));
    const geometry = model.sensors.map(({ position: { x, y } }) => ({ x, y }));
    await page.screenshot({ path: 'evidence/' + info.project.name + '-dense-' + width + '.png' });
    await page.locator('#table').evaluate((node, points) => {
      const c = (node as HTMLCanvasElement).getContext('2d')!;
      c.save();
      const scale = (node as HTMLCanvasElement).width / 360;
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.lineWidth = 1;
      c.strokeStyle = '#a51e65';
      c.setLineDash([3, 3]);
      for (const { x, y } of points) {
        c.beginPath();
        c.arc(x, y, 26, 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(20, 405);
      c.lineTo(340, 405);
      c.stroke();
      c.restore();
    }, geometry);
    await page.screenshot({
      path: 'evidence/' + info.project.name + '-geometry-' + width + '.png',
    });
  }
  await page.getByTestId('pause').tap();
  await page.getByTestId('back').tap();
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'Previous station' }).tap();
  await page.getByTestId('new-game').tap();
  await page.clock.runFor(34);
  expect((await state(page)).station).toBe(34);
  await expect(page.locator('#family-status')).toContainText('FORK');
  await page.getByRole('button', { name: 'Launch carrier' }).tap();
  const keys = await page.evaluate(async () => {
    const cache = (await caches.keys()).find((k) => k.includes('ricochet-radio'))!;
    return (await (await caches.open(cache)).keys()).map((r) => new URL(r.url).pathname);
  });
  expect(keys.filter((k) => /ident-[0-5]\.m4a/.test(k))).toHaveLength(6);
  expect(violations).toEqual([]);
  mkdirSync('evidence', { recursive: true });
  writeFileSync(
    'evidence/' + info.project.name + '-cache.json',
    JSON.stringify({ entries: keys.length, subpath: new URL(url).pathname, violations }, null, 2),
  );
});

test('legacy key saves repaint a gate when the first physical step opens its mask', async ({
  page,
}) => {
  await freeze(page);
  const old = fresh(7);
  old.active = true;
  old.gateKeys = [0];
  old.gate = 1;
  await page.addInitScript(
    (saved) => localStorage.setItem('ricochet-radio-save', JSON.stringify(saved)),
    old,
  );
  await page.goto('/');
  await page.getByTestId('continue').tap();
  await page.clock.runFor(50);
  await expect(page.locator('#family-status')).toContainText('KEYS 1/2');
  await expect
    .poll(() =>
      page.locator('.plate').evaluate((node) => {
        const canvas = node as HTMLCanvasElement,
          c = canvas.getContext('2d')!,
          scale = canvas.width / 360;
        const pixel = (x: number) => c.getImageData(x * scale, 280 * scale, 1, 1).data;
        const left = pixel(112),
          right = pixel(242);
        return left[2] - right[2];
      }),
    )
    .toBeGreaterThan(45);
});
