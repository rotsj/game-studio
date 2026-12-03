import { expect, test, type Page } from '@playwright/test';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { cases } from '../src/cases';

const palette = ['#1f1412', '#2f1f1b', '#f0e4ce', '#c99b42', '#b83227'];
async function capture(page: Page, name: string, browser: string) {
  const directory = browser === 'chromium' ? 'screenshots' : 'evidence/webkit-overhaul';
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: `${directory}/${name}.png`, fullPage: false, animations: 'disabled' });
}
async function layout(page: Page) {
  const metrics = await page.evaluate(() => {
    const box = (selector: string) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
    };
    return {
      scrollWidth: document.documentElement.scrollWidth, viewport: innerWidth,
      board: box('.evidence-inspector'), drawer: box('.deduction-drawer'),
      tabs: [...document.querySelectorAll('.binder-tabs button,.conclusion-tabs button,.reward-strip button')].map(e => ({ width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height })),
      height: innerHeight,
    };
  });
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.viewport);
  expect(metrics.board.bottom).toBeLessThanOrEqual(metrics.drawer.top + 1);
  expect(metrics.board.bottom - metrics.board.top).toBeGreaterThan(85);
  expect(metrics.drawer.bottom).toBeLessThanOrEqual(metrics.height);
  for (const control of metrics.tabs) {
    expect(control.width).toBeGreaterThanOrEqual(44);
    expect(control.height).toBeGreaterThanOrEqual(44);
  }
}

test('440×956 touch journey captures frame-one cues, a combo, near-miss and instant retry', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await capture(page, '01-title', info.project.name);
  await page.getByTestId('new-game').tap();
  await expect(page.getByTestId('tutorial-start')).toHaveCount(0);
  await expect(page.locator('.ghost-hand')).toBeVisible();
  await expect(page.locator('[data-guided="true"]')).toHaveCount(2);
  await layout(page);
  await capture(page, '02-onboarding', info.project.name);
  await page.getByTestId('record-c').dispatchEvent('pointerdown', { pointerType: 'touch' });
  await expect(page.locator('.evidence-slot.preview')).toContainText('Shaw diary');
  await expect(page.locator('.clue.pressed')).toHaveCount(1);
  await expect(page.locator('.ghost-hand')).toHaveCount(0);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('ninth-seal-save')!).found);
  expect(before).toEqual([]);
  await page.getByTestId('record-c').dispatchEvent('pointercancel');
  await expect(page.locator('.evidence-slot.preview')).toHaveCount(0);
  for (const id of ['c', 'd']) await page.getByTestId(`record-${id}`).tap();
  await page.getByRole('button', { name: cases[0].components[0].answer, exact: true }).tap();
  for (const id of ['a', 'b']) await page.getByTestId(`record-${id}`).tap();
  await page.getByRole('button', { name: cases[0].components[1].answer, exact: true }).tap();
  await expect(page.getByTestId('chain')).toContainText('×3');
  await expect(page.getByTestId('bank')).toContainText('300');
  await page.getByTestId('risk').tap();
  await expect(page.getByTestId('risk')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('tab-compare').tap();
  await layout(page);
  await capture(page, '03-gameplay', info.project.name);
  const final = cases[0].components[2];
  const wrong = final.choices.find(choice => choice !== final.answer)!;
  await page.getByRole('button', { name: wrong, exact: true }).tap();
  await expect(page.getByTestId('integrity')).toHaveAttribute('aria-label', '1 integrity remaining');
  await expect(page.getByTestId('bank')).toBeDisabled();
  await page.getByRole('button', { name: wrong, exact: true }).tap();
  await expect(page.getByTestId('gameover')).toBeVisible();
  await expect(page.getByText('1 deduction from sealing this dossier.')).toBeVisible();
  await capture(page, '04-gameover', info.project.name);
  // Measure from the activation event to the rendered board, without Playwright locator polling.
  const retryMs = await page.evaluate(async () => {
    const started = performance.now();
    document.querySelector<HTMLButtonElement>('[data-testid="restart"]')!.click();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    if (!document.querySelector('[data-testid="game-board"]')) throw Error('Retry did not render');
    return performance.now() - started;
  });
  expect(retryMs).toBeLessThan(300);
  await writeFile(`evidence/${info.project.name}-retry.json`, JSON.stringify({ retryMs, viewport: [440, 956], touch: true }));
  await layout(page);
  expect(errors).toEqual([]);
});

test('the five-color archive LUT and document grammar match the manifest', async ({ page }) => {
  for (const file of ['src/style.css', 'src/art.ts', 'src/platform.ts', 'public/icon.svg', 'index.html', 'public/manifest.webmanifest']) {
    const source = await readFile(file, 'utf8');
    for (const color of source.match(/#[\da-f]{6}\b/gi) ?? []) expect(palette, `${file}: ${color}`).toContain(color.toLowerCase());
  }
  await page.goto('/');
  const tokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return ['--bg', '--surface', '--ink', '--accent', '--alert'].map(token => style.getPropertyValue(token).trim());
  });
  expect(tokens).toEqual(palette);
  await page.getByTestId('new-game').tap();
  const style = await page.getByTestId('record-c').evaluate(e => {
    const s = getComputedStyle(e);
    return { radius: s.borderRadius, outline: s.outlineWidth, offset: s.outlineOffset, shadow: s.boxShadow, font: s.fontFamily };
  });
  expect(style.radius).toBe('4px');
  expect(style.outline).toBe('1px');
  expect(style.offset).toBe('-5px');
  expect(style.shadow).toBe('rgba(0, 0, 0, 0.45) 0px 6px 18px 0px');
  expect(style.font).toContain('Garamond');
  await expect(page.locator('.binder-tab')).toHaveText(['Records', 'Compare', 'Seal']);
});

test('the evidence scrolls independently while all deduction controls remain reachable', async ({ page }) => {
  for (const size of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 440, height: 956 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await page.getByTestId('new-game').tap();
    await layout(page);
    for (const clue of cases[0].clues) await page.getByTestId(`record-${clue.id}`).tap();
    await layout(page);
    await page.getByTestId('component-c3').tap();
    await layout(page);
    const answer = page.getByRole('button', { name: cases[0].components[2].answer, exact: true });
    const box = await answer.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(size.height);
    await answer.tap();
  }
});
