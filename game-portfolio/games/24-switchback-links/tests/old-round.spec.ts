import { freezeAt } from './freeze';
import { test, expect } from '@playwright/test';
import checkpoint from './fixtures/legacy-punch.json' with { type: 'json' };

for (const withKernel of [true, false]) {
  test(
    'pre-remaster Punch settles at the recorded lie ' +
      (withKernel ? 'with kernel' : 'from session only'),
    async ({ page }) => {
      const time = new Date('2026-11-30T12:00:00Z');
      await freezeAt(page, time);
      await page.addInitScript(
        ({ checkpoint, withKernel }) => {
          localStorage.setItem('switchback-links-save', JSON.stringify(checkpoint.save));
          if (withKernel)
            localStorage.setItem('switchback-links-kernel', JSON.stringify(checkpoint.kernel));
        },
        { checkpoint, withKernel },
      );
      await page.goto('/');
      await page.locator('[data-a=continue]').click();
      const snap = () =>
        page.evaluate(() =>
          (
            window as unknown as { __switchbackSnapshot: () => typeof checkpoint.expected }
          ).__switchbackSnapshot(),
        );
      const before = await snap();
      expect(before.ball).toEqual(checkpoint.save.active.ball);
      expect(before.clock).toBe(checkpoint.save.active.clock);
      await page.clock.runFor(3100);
      expect(await snap()).toMatchObject(checkpoint.expected);
    },
  );
}
