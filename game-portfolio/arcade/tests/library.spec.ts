import { test, expect } from './browser';
import games from '../../games.json' with { type: 'json' };

test('library search, filters, favorites, recent games and return navigation work on mobile', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.card-link')).toHaveCount(games.length);
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 440);
  await page.locator('#search').fill('Tideglass');
  await expect(page.locator('.card-link')).toHaveCount(1);
  await page.getByRole('button', { name: 'Save Tideglass', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Remove Tideglass', exact: true })).toBeVisible();
  await page.locator('#search').fill('Tideglass');
  await page.locator('.card-link').click();
  await expect(page).toHaveURL(/\/games\/tideglass\/$/);
  await page.getByRole('link', { name: 'Back to the Small Worlds game library' }).click();
  await expect(page.locator('.card-link')).toHaveCount(games.length);
  await page.locator('[data-view="recent"]').first().click();
  await expect(page.locator('.card-link')).toHaveCount(1);
  await expect(page.locator('.card-link')).toContainText('Tideglass');
  await page.locator('[data-view="all"]').first().click();
  await page
    .locator('.filter')
    .filter({ hasText: /^Think$/ })
    .click();
  const visible = await page.locator('.card-link').count();
  expect(visible).toBeGreaterThan(0);
  expect(visible).toBeLessThan(games.length);
  await page.locator('#search').fill('a game which does not exist');
  await expect(page.locator('.empty')).toBeVisible();
  await page.locator('#clear-search').click();
  await expect(page.locator('.card-link')).toHaveCount(games.length);
});

test('29-cyber-eternal-wars: library shows campaign progress and gauntlet best', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'cyber-eternal-wars-summary',
      JSON.stringify({ stage: 7, bestScore: 940 }),
    );
  });
  await page.goto('/');
  await page.locator('#search').fill('Cyber Eternal Wars');
  const card = page.locator('.card-link');
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute('href', '/games/cyber-eternal-wars/');
  await expect(card.locator('.progress-badge')).toHaveText(['Best 940', 'Stage 7']);
});

test('library remains usable when storage is denied, and fits desktop', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Denied', 'SecurityError');
      },
    });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.card-link')).toHaveCount(games.length);
  await page.getByRole('button', { name: 'Save Tideglass', exact: true }).click();
  await expect(page.locator('.collection-notice')).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 1440);
  await expect(page.locator('.card-link').first()).toHaveAttribute('href', '/games/tideglass/');
});

test('missing files return 404, routes canonicalize, and scorebook stays at its nested endpoint', async ({
  request,
}) => {
  const redirect = await request.get('/games/tideglass', { maxRedirects: 0 });
  expect([301, 307, 308]).toContain(redirect.status());
  expect(redirect.headers().location).toBe('/games/tideglass/');
  expect((await request.get('/games/tideglass/assets/missing.js')).status()).toBe(404);
  expect((await request.get('/games/not-a-game/')).status()).toBe(404);
  const result = await request.post('/games/dreadkeep/api/leaderboard?day=20261202', {
    data: { name: 'Invalid', replay: {} },
  });
  expect(result.status()).toBe(422);
  expect(result.headers()['content-type']).toContain('application/json');
  expect((await request.get('/games/dreadkeep/api/missing')).status()).toBe(404);
});

for (const game of games) {
  test(`${game.slug}: loads under its path and reopens offline`, async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const url = `/games/${game.slug.slice(3)}/`;
    const response = await page.goto(url);
    expect(response?.status()).toBe(200);
    const heading =
      game.slug === '25-velvet-vault'
        ? page.getByRole('button', { name: 'Velvet Vault home', exact: true })
        : page.locator('h1').first();
    await expect(heading).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Back to the Small Worlds game library' }),
    ).toBeVisible();
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(new URL(scope).pathname).toBe(url);
    // Activation alone does not mean the page is controlled or its initial
    // background update check has finished. Disconnect only after both settle.
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect(page.locator('.small-worlds-menu-tools [role="status"]')).toContainText('You’re up to date');
    await context.setOffline(true);
    await page.reload();
    await expect(heading).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Back to the Small Worlds game library' }),
    ).toBeVisible();
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });
}

// Exercise the menu augmentation across plain DOM, Svelte, React and Vue renderers.
for (const slug of ['tideglass', 'kilnkeeper', 'bramble-atlas', 'the-ninth-seal']) {
  test(`${slug}: starting and resuming play survives library menu augmentation`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/games/${slug}/`);
    await page.getByTestId('new-game').click();
    const tutorial = page.getByTestId('tutorial-start');
    if (await tutorial.count()) {
      if (await tutorial.isDisabled()) {
        for (const control of await page.locator('[data-action="lesson"],[data-try]').all())
          await control.click();
      }
      await tutorial.click();
    }
    await expect(page.getByTestId('game-board')).toBeVisible();
    await page.getByTestId('pause').click();
    await page.getByTestId('resume').click();
    await page.reload();
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('game-board')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('two game caches coexist, and an online load repairs corrupt cached assets', async ({
  page,
  context,
}) => {
  for (const route of ['tideglass', 'saffron-shift']) {
    await page.goto(`/games/${route}/`);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  }
  const keys = await page.evaluate(() => caches.keys());
  expect(keys.some((key) => key.startsWith('small-worlds-01-tideglass-'))).toBe(true);
  expect(keys.some((key) => key.startsWith('small-worlds-28-saffron-shift-'))).toBe(true);
  await page.evaluate(async () => {
    const name = (await caches.keys()).find((key) =>
      key.startsWith('small-worlds-28-saffron-shift-'),
    )!;
    const cache = await caches.open(name);
    await cache.put(
      new URL('./arcade-nav.js', location.href),
      new Response('throw new Error("corrupt cache")', {
        headers: { 'Content-Type': 'text/javascript' },
      }),
    );
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.reload();
  await expect(
    page.getByRole('link', { name: 'Back to the Small Worlds game library' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await context.setOffline(true);
  await page.goto('/games/tideglass/');
  await expect(page.locator('h1').first()).toBeVisible();
});
