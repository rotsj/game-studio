import type { Page } from '@playwright/test';

/** Freeze the explicit date before navigating. Clock installation briefly runs
 * between protocol calls, so pauseAt must always be later than installation. */
export async function freezeAt(page: Page, time: Date) {
  await page.clock.install({ time: new Date(time.getTime() - 60_000) });
  await page.clock.pauseAt(time);
}
