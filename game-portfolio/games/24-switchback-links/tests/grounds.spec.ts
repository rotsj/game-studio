import { test, expect } from '@playwright/test';
import { freshSession } from '../src/session';
import { HOLES, gatePos } from '../src/rules';

for (const width of [320, 440]) {
  test('captured pull thresholds, cancellation and second finger at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 956 });
    await page.goto('/');
    await page.locator('[data-a=new]').click();
    const canvas = page.getByTestId('course');
    // DOM pointer events preserve fractional CSS coordinates at non-integer scale.
    await canvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      // Synthetic PointerEvents have no native capture lease. Real mouse capture
      // is also exercised by campaign, lifecycle and play.spec.
      c.setPointerCapture = () => {};
    });
    async function pointer(type: string, id: number, units: number) {
      await canvas.evaluate(
        (el, { type, id, units }) => {
          const b = el.getBoundingClientRect();
          el.dispatchEvent(
            new PointerEvent(type, {
              pointerId: id,
              clientX: b.x + (b.width * (52 + units)) / 320,
              clientY: b.y + (b.height * 374) / 430,
              bubbles: true,
            }),
          );
        },
        { type, id, units },
      );
    }
    await pointer('pointerdown', 1, 0);
    await pointer('pointerup', 1, 7);
    await expect(page.locator('.hud')).toContainText('STROKES 0');
    await pointer('pointerdown', 2, 0);
    await pointer('pointermove', 2, 25);
    await pointer('pointerdown', 3, 0);
    await pointer('pointerup', 3, 25);
    await pointer('pointercancel', 2, 25);
    await pointer('pointerup', 2, 25);
    await expect(page.locator('.hud')).toContainText('STROKES 0');
    await pointer('pointerdown', 4, 0);
    await pointer('pointerup', 4, 8);
    await expect(page.locator('.hud')).toContainText('STROKES 1');
  });
}

test('legacy alternate, late terrain, reduced motion and sound bank reopen offline', async ({
  page,
  context,
}, info) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const save = freshSession();
  save.holes = Array.from({ length: 48 }, (_, i) => i);
  save.alt = true;
  save.reduced = true;
  await page.addInitScript((s) => {
    localStorage.setItem('switchback-links-save', JSON.stringify(s));
    localStorage.removeItem('switchback-links-kernel');
  }, save);
  await context.setOffline(true);
  await page.reload();
  const audio = await page.evaluate(async () => {
    const ctx = new AudioContext();
    const result = [];
    for (const asset of ['contacts', 'air0', 'air1', 'theme0', 'theme1', 'theme2']) {
      const response = await fetch('./grounds/' + asset + '.m4a');
      const b = await ctx.decodeAudioData(await response.arrayBuffer());
      // WebKit's stereo device mixer expands a mono file to identical L/R buffers.
      let difference = 0;
      if (asset === 'contacts' && b.numberOfChannels === 2) {
        const left = b.getChannelData(0),
          right = b.getChannelData(1);
        for (let i = 0; i < b.length; i += 97)
          difference = Math.max(difference, Math.abs(left[i] - right[i]));
      }
      result.push([b.numberOfChannels, b.duration, difference]);
    }
    await ctx.close();
    return result;
  });
  expect([1, 2]).toContain(audio[0][0]);
  expect(audio[0][2]).toBeLessThan(0.0001);
  expect(audio.slice(1).map((a) => a[0])).toEqual([2, 2, 2, 2, 2]);
  expect(audio.slice(3).every((a) => a[1] >= 45 && a[1] <= 60)).toBe(true);
  await page.locator('[data-a=map]').click();
  await page.locator('[data-hole="47"]').click();
  await expect(page.locator('.topbar-title')).toContainText('ALT TEE');
  await expect(page.locator('#app')).toHaveClass('quiet');
  await page.waitForTimeout(300);
  const visual = await page.getByTestId('course').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await page.waitForTimeout(170);
  expect(
    await page.getByTestId('course').evaluate((c: HTMLCanvasElement) => c.toDataURL()),
  ).toEqual(visual);
  const b = await page.getByTestId('course').boundingBox(),
    h = HOLES[47];
  await page.mouse.move(b!.x + (h.alt.x * b!.width) / 320, b!.y + (h.alt.y * b!.height) / 430);
  await page.mouse.down();
  await page.mouse.move(
    b!.x + ((h.alt.x - 22) * b!.width) / 320,
    b!.y + ((h.alt.y + 38) * b!.height) / 430,
  );
  await page.screenshot({ path: `evidence/${info.project.name}-offline-late.png` });
  await page.mouse.up();
  await expect(page.locator('.hud')).toContainText('STROKES 1');
});

test('registered material footprints and gate on both mobile widths', async ({ page }, info) => {
  const save = freshSession();
  save.holes = Array.from({ length: 48 }, (_, i) => i);
  await page.goto('/');
  await page.addInitScript((s) => {
    localStorage.setItem('switchback-links-save', JSON.stringify(s));
    localStorage.removeItem('switchback-links-kernel');
  }, save);
  await page.reload();
  for (const width of [320, 440]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 956 });
    for (const id of [8, 16, 24, 32, 40]) {
      await page.locator('[data-a=map]').click();
      await page.locator(`[data-hole="${id}"]`).click();
      await page
        .getByTestId('course')
        .evaluate(
          async () =>
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))),
        );
      const z = HOLES[id].zones[1];
      // Read physical pixel centers across the authoritative top edge. A CSS
      // logical pixel may cover a fractional number of pixels on the backing.
      const boundary = await page.getByTestId('course').evaluate((c: HTMLCanvasElement, z) => {
        const ctx = c.getContext('2d')!,
          scale = c.height / 430;
        const expected = z.kind === 'ice' ? [130, 158, 147] : [56, 82, 63];
        const x = Math.floor(((z.x + z.w * 0.35) * c.width) / 320);
        const rows = [];
        for (let y = Math.floor((z.y - 2) * scale); y < Math.ceil((z.y + 2) * scale); y++) {
          const data = ctx.getImageData(x, y, 1, 1).data;
          rows.push({
            offset: (y + 0.5) / scale - z.y,
            distance: Math.hypot(...expected.map((v, i) => data[i] - v)),
          });
        }
        return rows.sort((a, b) => a.distance - b.distance)[0];
      }, z);
      expect(boundary.distance, JSON.stringify({ id, width, boundary })).toBeLessThan(38);
      expect(boundary.offset).toBeGreaterThanOrEqual(-0.5);
      expect(boundary.offset).toBeLessThan(1.55);
      if (id === 32 && width === 440 && info.project.name === 'chromium') {
        const p = gatePos(HOLES[id].gates[0], 0);
        await page.getByTestId('course').evaluate(
          (el: HTMLCanvasElement, { zones, p }) => {
            const ctx = el.getContext('2d')!;
            ctx.save();
            ctx.setTransform(el.width / 320, 0, 0, el.height / 430, 0, 0);
            ctx.strokeStyle = '#ffb752';
            ctx.setLineDash([2, 3]);
            ctx.lineWidth = 0.7;
            for (const z of zones) ctx.strokeRect(z.x, z.y, z.w, z.h);
            ctx.strokeRect(p.x - 16, p.y - 9, 32, 18);
            ctx.restore();
          },
          { zones: HOLES[id].zones, p },
        );
        await page.screenshot({ path: 'screenshots/phase-3/bank-registration.jpg', quality: 90 });
      }
      await page.locator('[data-a=home]').click();
    }
  }
});
