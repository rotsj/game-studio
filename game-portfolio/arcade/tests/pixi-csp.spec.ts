import { expect, test } from '@playwright/test';

const pixiGames = [
  {
    slug: 'mothline',
    opening: [
      '[data-testid="new-game"]',
      '[data-action="lesson"]',
      '[data-testid="tutorial-start"]',
      '[data-slot="0"]',
      '[data-lamp="amber"]',
    ],
    action: '[data-action="wave"]',
    changed: '#moth-count',
  },
  {
    slug: 'dreadkeep',
    opening: [
      '[data-testid="new-game"]',
      '[data-action-lesson="true"]',
      '[data-action-lesson="true"]',
      '[data-testid="tutorial-start"]',
    ],
    action: '[data-testid="release"]',
    changed: '#phase-controls',
  },
];

for (const game of pixiGames) {
  test(`${game.slug} initializes and plays under the aggregate strict CSP`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(`/games/${game.slug}/`);
    expect(response?.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(response?.headers()['content-security-policy']).not.toContain('unsafe-eval');
    for (const selector of game.opening) await page.locator(selector).click();
    await expect(page.getByTestId('game-board')).toBeVisible();
    await expect(page.locator('canvas[data-renderer="pixi"][data-ready="true"]')).toBeVisible();
    await expect(page.getByText(/graphics (could not|device could not) start/i)).toHaveCount(0);
    const changed = page.locator(game.changed);
    const before = await changed.innerText();
    await page.locator(game.action).click();
    await expect.poll(() => changed.innerText()).not.toBe(before);
    expect(errors).toEqual([]);
  });
}
