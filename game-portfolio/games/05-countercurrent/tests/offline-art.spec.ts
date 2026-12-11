import { test, expect } from './muted-browser';
import { mkdir, writeFile } from 'node:fs/promises';
import { courses } from '../src/rules';

test('installed scope decodes every score and reopens every late-course plate and daily seed offline', async ({
  page,
  context,
}, info) => {
  test.setTimeout(240000);
  await page.addInitScript(() => {
    if (localStorage.getItem('countercurrent-save')) return;
    localStorage.setItem(
      'countercurrent-save',
      JSON.stringify({
        version: 4,
        unlocked: 17,
        medals: Array(18).fill(0),
        scores: Array(18).fill(0),
        best: Array(18).fill(0),
        selectedHull: 'bulwark',
        runs: 1,
        settings: { music: false, sfx: false, reducedMotion: true },
        race: null,
      }),
    );
  });
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  const inventory = await page.evaluate(async () => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith('countercurrent-'))!,
    );
    const urls = await cache.keys();
    const audio = new OfflineAudioContext(1, 1, 48000);
    const results = [];
    // Decode sequentially so QA does not retain twelve full-length PCM stems.
    for (const url of urls.filter((u) => u.url.endsWith('.ogg'))) {
      const pcm = await audio.decodeAudioData(await (await fetch(url)).arrayBuffer());
      results.push({
        file: url.url.split('/').pop(),
        seconds: pcm.duration,
        channels: pcm.numberOfChannels,
      });
    }
    return { results, files: urls.length };
  });
  expect(inventory.results).toHaveLength(24);
  for (const f of inventory.results.filter((s) => s.file!.startsWith('reach-')))
    expect(f.seconds).toBeCloseTo(80, 1);
  await mkdir('evidence/remaster', { recursive: true });
  await writeFile(
    'evidence/remaster/' + info.project.name + '-decodes.json',
    JSON.stringify(inventory, null, 2),
  );
  for (let i = 0; i < courses.length; i++) {
    await page.getByLabel('Choose heat').tap();
    await page.locator(`[data-course="${i}"]`).tap();
    await page.getByTestId('new-game').tap();
    await expect(page.locator('#world')).toHaveAttribute(
      'data-race',
      new RegExp('"course":' + i + ','),
    );
    const size = await page.evaluate(async (i) => {
      const img = new Image();
      img.src = './river/course-' + String(i + 1).padStart(2, '0') + '.avif';
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    }, i);
    expect(size).toEqual([2048, 4096]);
    if (i === 17)
      await page.screenshot({
        path: 'evidence/remaster/' + info.project.name + '-rapids-reduced.png',
      });
    await page.getByTestId('pause').tap();
    await page.locator('.dialog [data-action=menu]').tap();
  }
  await page.getByLabel('Choose heat').tap();
  await page.locator('[data-action=daily]').tap();
  await page.locator('#rudder').tap();
  await expect(page.locator('.race')).not.toHaveClass(/ready/);
  const daily = await page
    .locator('#world')
    .evaluate((el) => JSON.parse((el as HTMLElement).dataset.race!));
  expect(daily.seed).toBeGreaterThan(0);
});
