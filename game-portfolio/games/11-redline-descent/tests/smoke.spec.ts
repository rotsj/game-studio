import { test, expect, type Page } from '@playwright/test';
import { fresh, step } from '../src/game';
async function begin(page: Page) {
  await page.getByTestId('new-game').click();
  const tutorial = page.getByTestId('tutorial-start');
  if (await tutorial.count()) {
    await page.screenshot({ path: 'evidence/onboarding.png', fullPage: true });
    if (await tutorial.isDisabled()) {
      const practice = page.locator('[data-action="lesson"]');
      if (await practice.count()) await practice.click();
      for (const bell of await page.locator('[data-try]').all()) await bell.click();
    }
    await tutorial.click();
  }
  await expect(page.getByTestId('game-board')).toBeVisible();
}
test('new game, onboarding, pause, resume, restart, and saved continuation', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const failures: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url() + ': ' + r.status());
  });
  await page.goto('/');
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-menu.png`, fullPage: true });
  await begin(page);
  await page.screenshot({ path: `evidence/${info.project.name}-game.png`, fullPage: true });
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-pause.png`, fullPage: true });
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  const tutorial = page.getByTestId('tutorial-start');
  if (await tutorial.count()) {
    if (await tutorial.isDisabled()) {
      for (const item of await page.locator('[data-action=lesson],[data-try]').all())
        await item.click();
    }
    await tutorial.click();
  }
  await expect(page.getByTestId('game-board')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(errors).toEqual([]);
  expect(failures).toEqual([]);
});
test('independent audio settings survive reload and credits are reachable', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  const music = page.getByTestId('music'),
    sfx = page.getByTestId('sfx');
  await expect(music).toBeVisible();
  const originalMusic = await music.isChecked(),
    originalSfx = await sfx.isChecked();
  await music.setChecked(!originalMusic);
  await sfx.setChecked(!originalSfx);
  await page.screenshot({ path: `evidence/${info.project.name}-settings.png`, fullPage: true });
  await page.reload();
  await page.getByTestId('settings').click();
  await expect(music).toBeChecked({ checked: !originalMusic });
  await expect(sfx).toBeChecked({ checked: !originalSfx });
  await page.getByTestId('back').click();
  await page.getByTestId('credits').click();
  await expect(page.getByTestId('back')).toBeVisible();
});
test('portrait viewports retain visible touch controls', async ({ page }) => {
  for (const size of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 440, height: 956 },
  ]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await expect(page.getByTestId('new-game')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await begin(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    const pause = await page.getByTestId('pause').boundingBox();
    expect(pause?.x).toBeGreaterThanOrEqual(0);
    expect(pause?.y).toBeGreaterThanOrEqual(0);
  }
});
test('production service worker precaches a complete offline launch', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!;
    return fetch(link.href).then((r) => r.json());
  });
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await begin(page);
  await context.setOffline(false);
});
test('corrupt saves recover without uncaught exceptions', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await begin(page);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.length).toBeGreaterThan(0);
  await page.evaluate((keys) => {
    for (const key of keys) localStorage.setItem(key, '{bad json');
  }, keys);
  await page.reload();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await begin(page);
  expect(errors).toEqual([]);
});

test('storage denial is recoverable and resumed screens survive suspension', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await begin(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  expect(errors).toEqual([]);
});
test('measures browser startup and presentation cadence', async ({ page }, info) => {
  await page.goto('/');
  await begin(page);
  const measurements = await page.evaluate(async () => {
    const timings: number[] = [];
    let previous = performance.now();
    await new Promise<void>((resolve) => {
      const frame = (t: number) => {
        timings.push(t - previous);
        previous = t;
        if (timings.length < 90) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    const sorted = timings.slice(1).sort((a, b) => a - b);
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    return {
      browser: navigator.userAgent,
      viewport: [innerWidth, innerHeight],
      domInteractiveMs: navigation.domInteractive,
      rafMedianMs: sorted[Math.floor(sorted.length * 0.5)],
      rafP95Ms: sorted[Math.floor(sorted.length * 0.95)],
      samples: sorted.length,
      note: 'Desktop browser emulation. RAF cadence, not physical-device GPU/frame time.',
    };
  });
  await import('node:fs/promises').then((fs) =>
    fs.writeFile(
      `evidence/${info.project.name}-performance.json`,
      JSON.stringify(measurements, null, 2),
    ),
  );
  expect(Number.isFinite(measurements.rafMedianMs)).toBe(true);
});

test('all mine music and Foley decode offline and the saved first kill survives reload', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.getByTestId('new-game').tap();
  await page.keyboard.press('Space');
  await page.getByTestId('pause').tap();
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.getByTestId('pause').tap();
  const result = await page.evaluate(async () => {
    const audio = new OfflineAudioContext(1, 1, 48000);
    const urls = (
      await (
        await caches.open((await caches.keys()).find((k) => k.startsWith('redline-descent-'))!)
      ).keys()
    )
      .map((req) => req.url)
      .filter((u) => u.endsWith('.ogg'));
    const durations = [];
    for (const url of urls) {
      const buf = await audio.decodeAudioData(await (await fetch(url)).arrayBuffer());
      durations.push(buf.duration);
      if (buf.numberOfChannels !== (url.includes('/score-') ? 2 : 1)) throw Error(url);
    }
    return {
      count: urls.length,
      loops: durations.filter((t) => t >= 35).length,
      kills: JSON.parse(localStorage.getItem('redline-descent-save')!).run.kills,
    };
  });
  expect(result).toEqual({ count: 44, loops: 12, kills: 1 });
});

test('backgrounding a safe chamber suspends its mix and preserves the pending draft', async ({
  page,
}) => {
  let run = fresh(1);
  while (run.status === 'play') run = step(run, 0, false);
  expect(run.status).toBe('draft');
  await page.addInitScript(() => {
    const suspend = AudioContext.prototype.suspend;
    AudioContext.prototype.suspend = function () {
      document.documentElement.dataset.mixSuspended = 'true';
      return suspend.call(this);
    };
  });
  await page.goto('/');
  await page.evaluate(
    (run) =>
      localStorage.setItem(
        'redline-descent-save',
        JSON.stringify({
          version: 1,
          run,
          best: run.room,
          settings: { music: true, sfx: true, reducedMotion: true },
          suit: run.suit,
        }),
      ),
    run,
  );
  await page.reload();
  await page.getByTestId('continue').tap();
  await expect(page.locator('.draft')).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.removeAttribute('data-mix-suspended');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('html')).toHaveAttribute('data-mix-suspended', 'true');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('[data-draft]')).toHaveCount(run.pending.length);
});
