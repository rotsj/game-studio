import { expect, test } from './browser';

const mothline = {
  slug: 'mothline',
  opening: ['[data-testid="new-game"]', '[data-slot="0"]', '[data-lamp="amber"]'],
  action: '[data-action="wave"]',
  changed: '#build-caption',
};
const rendererGames = [
  { ...mothline, renderer: 'canvas', query: '?renderer=canvas' },
  { ...mothline, renderer: 'pixi', query: '?renderer=pixi' },
  {
    slug: 'dreadkeep',
    renderer: 'pixi',
    query: '',
    opening: ['[data-testid="new-game"]'],
    action: '[data-testid="release"]',
    changed: '#phase-controls',
  },
];

for (const game of rendererGames) {
  const title = `${game.slug} initializes and plays with ${game.renderer} under the aggregate strict CSP`;
  test(title, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(`/games/${game.slug}/${game.query}`);
    expect(response?.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(response?.headers()['content-security-policy']).not.toContain('unsafe-eval');
    for (const selector of game.opening) await page.locator(selector).click();
    await expect(page.getByTestId('game-board')).toBeVisible();
    await expect(
      page.locator(`canvas[data-renderer="${game.renderer}"][data-ready="true"]`),
    ).toBeVisible();
    await expect(page.getByText(/graphics (could not|device could not) start/i)).toHaveCount(0);
    const changed = page.locator(game.changed);
    const before = await changed.innerText();
    await page.locator(game.action).click();
    await expect.poll(() => changed.innerText()).not.toBe(before);
    expect(errors).toEqual([]);
  });
}
