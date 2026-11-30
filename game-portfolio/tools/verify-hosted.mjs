import {
  chromium,
  webkit,
  expect,
} from '../games/11-redline-descent/node_modules/@playwright/test/index.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const allDeployments = JSON.parse(
  await readFile(path.join(root, 'evidence/volume-two-deployments.json'), 'utf8'),
);
const selected = process.argv[2];
const deployments = selected ? allDeployments.filter((g) => g.slug === selected) : allDeployments;
if (!deployments.length) throw new Error('No matching deployment');
const results = selected
  ? JSON.parse(
      await readFile(path.join(root, 'evidence/volume-two-hosted-checks.json'), 'utf8').catch(
        (error) => {
          if (error.code === 'ENOENT') return '[]';
          throw error;
        },
      ),
    ).filter((r) => r.slug !== selected)
  : [];
for (const [engine, launcher] of [
  ['chromium', chromium],
  ['webkit', webkit],
]) {
  const browser = await launcher.launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    for (const game of deployments) {
      const context = await browser.newContext({
        viewport: { width: 440, height: 956 },
        deviceScaleFactor: 2,
        hasTouch: true,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const local = JSON.parse(
        await readFile(path.join(root, 'games', game.slug, 'dist/build-info.json'), 'utf8'),
      );
      const response = await context.request.get(game.url + '/build-info.json');
      expect(response.status()).toBe(200);
      expect(await response.json()).toEqual(local);
      await page.goto(game.url);
      await expect(page.getByTestId('new-game')).toBeVisible();
      await page.getByTestId('new-game').click();
      const classChoice = page.locator('[data-class="vanguard"]');
      if (await classChoice.count()) await classChoice.click();
      while (await page.locator('[data-action-lesson]').count())
        await page.locator('[data-action-lesson]').click();
      const tutorial = page.getByTestId('tutorial-start');
      if (await tutorial.count()) {
        if (await tutorial.isDisabled()) {
          const practice = page.locator('[data-action="lesson"]');
          if (await practice.count()) await practice.click();
          for (const item of await page.locator('[data-try]').all()) await item.click();
        }
        await tutorial.click();
      }
      await expect(page.getByTestId('game-board')).toBeVisible();
      await page.getByTestId('pause').click();
      await expect(page.getByTestId('resume')).toBeVisible();
      await page.getByTestId('resume').click();
      await expect(page.getByTestId('game-board')).toBeVisible();
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
      await context.setOffline(true);
      await page.reload();
      await page.getByTestId('continue').click();
      await expect(page.getByTestId('game-board')).toBeVisible();
      expect(errors).toEqual([]);
      await page.screenshot({
        path: path.join(root, 'games', game.slug, 'evidence', `${engine}-hosted-offline.png`),
        fullPage: true,
      });
      results.push({
        slug: game.slug,
        engine,
        url: game.url,
        build: local.version,
        startup: true,
        tutorial: true,
        pauseResume: true,
        offlineSavedContinue: true,
        uncaughtErrors: errors,
        checkedAt: new Date().toISOString(),
      });
      console.log(`${engine} ${game.slug}: hosted build, controls and offline continuation passed`);
      await context.close();
      await writeFile(
        path.join(root, 'evidence/volume-two-hosted-checks.json'),
        JSON.stringify(results, null, 2) + '\n',
      );
    }
  } finally {
    await browser.close();
  }
}
