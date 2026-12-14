import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from './browser';
import games from '../../games.json' with { type: 'json' };

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '../../../audit-screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

type GameContract = {
  opening: string[];
  board: string;
};

const CONTRACTS: Record<string, GameContract> = {
  '01-tideglass': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '02-kilnkeeper': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '03-rookwake': { opening: [], board: '[data-testid="game-board"]' },
  '04-bramble-atlas': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '05-countercurrent': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '06-bellwether': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '07-mothline': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '08-cairnfall': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '09-the-ninth-seal': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '10-foldgarden': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '11-redline-descent': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '12-ashen-expedition': {
    opening: ['[data-testid="new-game"]', '[data-class="vanguard"]'],
    board: '[data-testid="game-board"]',
  },
  '13-lucky-factory': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '14-crown-and-consequence': {
    opening: ['[data-testid="new-game"]'],
    board: '[data-testid="game-board"]',
  },
  '15-corebound': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '16-tint-tactics': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '17-sunward-city': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '18-clockwork-house': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '19-wordweft': { opening: ['[data-testid="new-game"]'], board: '.puzzle-grid' },
  '20-dreadkeep': { opening: ['[data-testid="new-game"]'], board: '#keep-view canvas' },
  '21-ricochet-radio': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '22-brine-and-brass': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '23-vellum-oath': { opening: ['[data-testid="new-game"]'], board: '[data-testid="game-board"]' },
  '24-switchback-links': { opening: ['[data-a="new"]'], board: '[data-testid="course"]' },
  '25-velvet-vault': { opening: ['[data-action="start"]'], board: '.board' },
  '26-ember-choir': { opening: ['[data-a="new"]'], board: '.board' },
  '27-junction-bloom': { opening: ['[data-a="new"]'], board: '.rail' },
  '28-saffron-shift': { opening: ['[data-a="new"]'], board: '.stations' },
  '29-cyber-eternal-wars': {
    opening: ['role=button[name="Campaign"]', 'role=button[name="Deploy"]'],
    board: '[data-testid="game-board"]',
  },
};

async function inspectDomLayout(page: Page, stage: string) {
  return page.evaluate((stageLabel) => {
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    const bodySw = document.body.scrollWidth;
    const issues: string[] = [];

    if (sw > vw + 1 || bodySw > vw + 1) {
      issues.push(`${stageLabel}: horizontal overflow (clientWidth=${vw}, docScroll=${sw}, bodyScroll=${bodySw})`);
    }

    const controls = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button, a[href], [role="button"], details > summary:first-of-type',
      ),
    ).filter((el) => {
      // Closed disclosures can retain geometry for controls the browser does not render.
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });

    const hasHorizontalScrollAncestor = (el: HTMLElement): boolean => {
      let cur = el.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const st = getComputedStyle(cur);
        if (
          (st.overflowX === 'auto' || st.overflowX === 'scroll') &&
          cur.scrollWidth > cur.clientWidth + 2
        ) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    };

    for (const el of controls) {
      const rect = el.getBoundingClientRect();
      if ((rect.left < -2 || rect.right > vw + 2) && !hasHorizontalScrollAncestor(el)) {
        const label = (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40);
        issues.push(`${stageLabel}: control "${label}" off-screen horizontally (${Math.round(rect.left)}..${Math.round(rect.right)} vs ${vw})`);
      }
    }

    for (let i = 0; i < controls.length; i++) {
      const a = controls[i];
      const ra = a.getBoundingClientRect();
      for (let j = i + 1; j < controls.length; j++) {
        const b = controls[j];
        if (a.contains(b) || b.contains(a)) continue;
        // Hub cards intentionally float the favorite star button over the card link corner.
        if (
          (a.classList.contains('card-link') && b.classList.contains('favorite')) ||
          (b.classList.contains('card-link') && a.classList.contains('favorite'))
        ) {
          continue;
        }
        const rb = b.getBoundingClientRect();
        const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ox > 4 && oy > 4) {
          const la = (a.textContent || a.getAttribute('aria-label') || a.tagName).trim().slice(0, 24);
          const lb = (b.textContent || b.getAttribute('aria-label') || b.tagName).trim().slice(0, 24);
          issues.push(`${stageLabel}: overlapping controls "${la}" & "${lb}" (${Math.round(ox)}x${Math.round(oy)}px)`);
        }
      }
    }

    return { vw, sw, bodySw, issues };
  }, stage);
}

test('layout audit checks the disclosure summary and its expanded controls', async ({ page }) => {
  await page.setContent(`
    <style>
      button, summary { position: absolute; left: 10px; width: 120px; height: 44px; }
      summary, #menu { top: 10px; }
      details button, #tile { top: 80px; }
    </style>
    <details><summary>Updates</summary><button>Check for updates</button></details>
    <button id="menu">Menu</button><button id="tile">Tile</button>
  `);

  const issues = async () => (await inspectDomLayout(page, 'fixture')).issues;
  const summaryOverlap = expect.stringContaining('overlapping controls "Updates" & "Menu"');
  expect(await issues()).toEqual([summaryOverlap]);

  await page.locator('details').evaluate((details) => details.setAttribute('open', ''));
  expect(await issues()).toEqual([
    summaryOverlap,
    expect.stringContaining('overlapping controls "Check for updates" & "Tile"'),
  ]);
});

test('Root Arcade Hub (/) loads cleanly, renders every game, filters, and passes layout audit', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedAssets: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedAssets.push(`${res.status()} ${res.url()}`);
  });

  await page.goto('/');
  await expect(page.locator('.card-link')).toHaveCount(games.length);
  await expect(page.locator('.library-head .eyebrow')).toHaveText(`ALL ${games.length} GAMES`);

  // Verify all preview images load with naturalWidth > 0 (scroll lazy images into view)
  const brokenImages = await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('img'));
    for (const img of imgs) {
      img.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
          setTimeout(resolve, 3000);
        });
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute('src') || 'unknown');
  });
  expect(brokenImages, 'broken hub images').toEqual([]);

  // Check zero horizontal overflow and layout
  const hubLayout = await inspectDomLayout(page, 'arcade-hub');
  expect(hubLayout.issues, 'hub layout issues').toEqual([]);

  // Capture 00-arcade-hub.png
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, '00-arcade-hub.png'),
    fullPage: false,
    scale: 'css',
  });

  // Verify category filter pills filter cards cleanly without layout breakage
  const filterButtons = page.locator('.filters .filter');
  const filterCount = await filterButtons.count();
  expect(filterCount).toBeGreaterThan(1);
  for (let i = 1; i < filterCount; i++) {
    await filterButtons.nth(i).tap();
    const visibleCards = await page.locator('.card-link').count();
    expect(visibleCards).toBeGreaterThan(0);
    expect(visibleCards).toBeLessThan(games.length);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow, 'overflow after category filter').toBe(false);
  }

  // Reset to All and verify search bar
  await filterButtons.first().tap();
  await expect(page.locator('.card-link')).toHaveCount(games.length);
  await page.locator('#search').fill('Tideglass');
  await expect(page.locator('.card-link')).toHaveCount(1);
  await page.locator('#search').fill('');
  await expect(page.locator('.card-link')).toHaveCount(games.length);

  expect(consoleErrors, 'hub console errors').toEqual([]);
  expect(pageErrors, 'hub page errors').toEqual([]);
  expect(failedAssets, 'hub failed assets').toEqual([]);
});

for (const game of games) {
  const num = game.slug.slice(0, 2);
  const route = `/games/${game.slug.slice(3)}/`;

  test(`${game.slug}: subpath PWA, SW isolation, ← Arcade nav, tap-to-play & visual audit`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    const contract = CONTRACTS[game.slug];
    expect(contract, `missing contract for ${game.slug}`).toBeDefined();

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedAssets: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400) failedAssets.push(`${res.status()} ${res.url()}`);
    });

    const pageResp = await page.goto(route);
    expect(pageResp?.status()).toBe(200);

    // Verify 200 OK for ./manifest.webmanifest and ./sw.js
    const manifestResp = await page.request.get(`${route}manifest.webmanifest`);
    expect(manifestResp.status(), `${game.slug} manifest.webmanifest`).toBe(200);
    const manifestJson = await manifestResp.json();
    expect(manifestJson.start_url).toBe('./');
    expect(manifestJson.scope).toBe('./');

    const swResp = await page.request.get(`${route}sw.js`);
    expect(swResp.status(), `${game.slug} sw.js`).toBe(200);

    // Verify isolated Service Worker registration scope
    const swScope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(new URL(swScope).pathname).toBe(route);

    // Verify contextual "← Arcade" button is visible and respects safe area
    const arcadeLink = page.getByRole('link', { name: 'Back to the Small Worlds game library' });
    await expect(arcadeLink).toBeVisible();
    const linkBox = await arcadeLink.boundingBox();
    expect(linkBox).not.toBeNull();
    expect(linkBox!.y).toBeGreaterThanOrEqual(0);
    expect(linkBox!.x).toBeGreaterThanOrEqual(0);
    expect(linkBox!.x + linkBox!.width).toBeLessThanOrEqual(440);

    await page.evaluate(
      () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );

    // Inspect title layout and capture title screenshot
    const titleLayout = await inspectDomLayout(page, `${game.slug}-title`);
    expect(titleLayout.issues, `${game.slug} title layout issues`).toEqual([]);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${num}-title.png`),
      fullPage: false,
      scale: 'css',
    });

    // Boot past title screen on touch tap into active gameplay
    for (const selector of contract.opening) {
      const btn = page.locator(selector).first();
      await expect(btn, `${game.slug} opening button ${selector}`).toBeVisible();
      await btn.tap();
    }

    await expect(page.locator(contract.board).first(), `${game.slug} active board`).toBeVisible();
    await page.waitForTimeout(300);

    // Inspect active play layout and capture play screenshot
    const playLayout = await inspectDomLayout(page, `${game.slug}-play`);
    expect(playLayout.issues, `${game.slug} play layout issues`).toEqual([]);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${num}-play.png`),
      fullPage: false,
      scale: 'css',
    });

    // Verify "← Arcade" navigates cleanly back to /
    await page.goto(route);
    await expect(arcadeLink).toBeVisible();
    await arcadeLink.tap();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.card-link')).toHaveCount(games.length);

    expect(failedAssets, `${game.slug} failed assets`).toEqual([]);
    expect(consoleErrors, `${game.slug} console errors`).toEqual([]);
    expect(pageErrors, `${game.slug} page errors`).toEqual([]);
  });
}
