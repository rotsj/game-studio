import { test, expect } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { serveArcade } from './helpers/arcade';
import { finish, game, snap, turn } from './helpers/browser';
import { rush, saveWith } from './helpers/service';

test('assembled kitchen installs under CSP, decodes offline, and credits one dated three-service Daily', async ({
  page,
  context,
}, info) => {
  test.setTimeout(300000);
  const site = await serveArcade();
  const errors: string[] = [];
  try {
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('request', (req) => {
      if (!req.url().startsWith(site.url)) errors.push('Outside scope: ' + req.url());
    });
    await page.exposeFunction('reportKitchenViolation', (directive: string) =>
      errors.push('CSP: ' + directive),
    );
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as any).reportKitchenViolation(e.violatedDirective),
      );
    });
    const start = Date.now();
    await page.goto(site.url);
    await expect(page.locator('[data-a=new]')).toBeVisible();
    const coldMenu = { ms: Date.now() - start, bytes: site.bytes() };
    await page.locator('[data-a=new]').click();
    await page.locator('.cook-btn').click();
    expect((await game(page)).turn).toBe(1);
    const firstAction = { ms: Date.now() - start, bytes: site.bytes() };
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const throughInstall = site.bytes();
    const cached = await page.evaluate(async () => {
      const cache = await caches.open(
        (await caches.keys()).find((k) => k.startsWith('small-worlds-28-saffron-shift'))!,
      );
      const keys = await cache.keys();
      let bytes = 0;
      for (const k of keys) bytes += (await (await cache.match(k))!.arrayBuffer()).byteLength;
      return {
        files: keys.length,
        bytes,
        scoped: keys.every((k) => k.url.startsWith(location.origin + '/games/saffron-shift/')),
      };
    });
    expect(cached.scoped).toBe(true);
    await context.setOffline(true);
    const warm = Date.now();
    await page.reload();
    await expect(page.locator('[data-a=new]')).toBeVisible();
    const offlineMenuMs = Date.now() - warm;
    const decoded = await page.evaluate(async () => {
      const ctx = new OfflineAudioContext(2, 48000, 48000);
      const result = [];
      for (const name of ['calls', 'room', 'market', 'rush', 'midnight']) {
        const response = await fetch('./bistro/' + name + '.m4a');
        const buf = await ctx.decodeAudioData(await response.arrayBuffer());
        result.push({ name, seconds: buf.duration, channels: buf.numberOfChannels });
      }
      return result;
    });
    expect(decoded.every((x) => x.seconds > 10 && x.channels > 0)).toBe(true);
    await page.locator('[data-nav=book]').click();
    await expect(page.locator('.recipe-book article')).toHaveCount(12);
    await page.screenshot({ path: 'evidence/book-offline-' + info.project.name + '.png' });
    await page.locator('[data-nav=home]').click();
    await page.clock.setFixedTime(new Date('2026-11-30T12:00:00Z'));
    await page.locator('[data-a=daily]').click();
    await turn(page);
    const saved = (await snap(page)).save.active;
    await page.reload();
    await page.clock.setFixedTime(new Date('2026-12-01T12:00:00Z'));
    await page.locator('[data-a=continue]').click();
    expect((await snap(page)).save.active).toEqual(saved);
    for (let i = 0; i < 3; i++) {
      await finish(page);
      await page.locator('[data-a=claim]').click();
    }
    const final = (await snap(page)).save;
    expect(Object.keys(final.daily)).toEqual(['2026-11-30']);
    expect(final.cleared).toEqual([]);
    await page.reload();
    expect((await snap(page)).save.daily).toEqual(final.daily);
    // A pre-existing late career can return to its three hot stations entirely offline.
    const state = rush().g;
    await page.addInitScript((save) => {
      localStorage.setItem('saffron-shift-save', JSON.stringify(save));
      localStorage.removeItem('saffron-shift-kernel-v1');
    }, saveWith(state));
    await page.reload();
    await page.locator('[data-a=continue]').click();
    expect(await game(page)).toEqual(state);
    await expect(page.locator('.small-worlds-menu-tools')).toHaveCount(0);
    await page.locator('[data-a=pause]').click();
    await page.locator('[data-a=resume]').click();
    expect(await game(page)).toEqual(state);
    expect(errors).toEqual([]);
    writeFileSync(
      'evidence/scope-' + info.project.name + '.json',
      JSON.stringify(
        { coldMenu, firstAction, throughInstall, cached, offlineMenuMs, decoded },
        null,
        2,
      ),
    );
  } finally {
    await context.setOffline(false);
    await site.close();
  }
});

test('10 Mb/s cold launch and warm installed input', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'The shaped transfer sample uses one browser.');
  test.setTimeout(120000);
  const site = await serveArcade(true);
  try {
    const start = performance.now();
    await page.goto(site.url);
    await expect(page.locator('[data-a=new]')).toBeVisible();
    const menu = { ms: performance.now() - start, bytes: site.bytes() };
    await page.locator('[data-a=new]').click();
    await page.locator('.cook-btn').click();
    expect((await game(page)).turn).toBe(1);
    const firstBeat = { ms: performance.now() - start, bytes: site.bytes() };
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const installed = { ms: performance.now() - start, bytes: site.bytes() };
    await context.setOffline(true);
    const warm = performance.now();
    await page.reload();
    await page.locator('[data-a=new]').click();
    await page.locator('.cook-btn').click();
    expect((await game(page)).turn).toBe(1);
    writeFileSync(
      'evidence/shaped-chromium.json',
      JSON.stringify(
        { menu, firstBeat, installed, offlineFirstBeatMs: performance.now() - warm },
        null,
        2,
      ),
    );
  } finally {
    await context.setOffline(false);
    await site.close();
  }
});
