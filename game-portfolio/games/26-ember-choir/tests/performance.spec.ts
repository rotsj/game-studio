import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { choose } from './helpers/policy';
import { STAGES } from '../src/rules';
import type { Active } from '../src/session';

type Timings = { frames: number[]; preview: number[]; running: boolean };
test('rapid trace and refill keep the board interactive during settlement', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('[data-a=new]').tap();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.evaluate(() => {
    const w = window as unknown as { measure: Timings };
    const m = (w.measure = { frames: [], preview: [], running: true } as Timings);
    let prior = performance.now();
    const frame = (t: number) => {
      if (m.running) {
        m.frames.push(t - prior);
        prior = t;
        requestAnimationFrame(frame);
      }
    };
    requestAnimationFrame(frame);
    document.addEventListener(
      'pointermove',
      (e) => {
        if (!m.running || !e.buttons) return;
        const begin = performance.now();
        requestAnimationFrame(() => m.preview.push(performance.now() - begin));
      },
      { capture: true },
    );
  });
  for (let turn = 0; turn < 6; turn++) {
    const a = await page.evaluate(
      () =>
        (
          window as unknown as { __choir: { state: () => { save: { active: Active } } } }
        ).__choir.state().save.active,
    );
    const path = choose(STAGES[a.stage], a.cells, a.objectives, a.turns, a.loadout);
    const board = await page.locator('.board').boundingBox();
    const at = (i: number) =>
      [
        board!.x + (((i % 6) + 0.5) * board!.width) / 6,
        board!.y + ((Math.floor(i / 6) + 0.5) * board!.height) / 7,
      ] as const;
    await page.mouse.move(...at(path[0]));
    await page.mouse.down();
    for (const i of path.slice(1)) await page.mouse.move(...at(i));
    await page.mouse.up();
    await expect(page.locator('.endpoint-count')).toHaveText(String(path.length));
    await page.locator('[data-a=commit]').click();
    if (await page.locator('[data-a=claim]').isVisible())
      await page.locator('[data-a=claim]').click();
  }
  const result = await page.evaluate(() => {
    const m = (window as unknown as { measure: Timings }).measure;
    m.running = false;
    return m;
  });
  const summarize = (a: number[]) => {
    const s = a.toSorted((x, y) => x - y);
    return {
      n: s.length,
      median: s[Math.floor(s.length * 0.5)],
      p95: s[Math.floor(s.length * 0.95)],
      p99: s[Math.floor(s.length * 0.99)],
      max: s.at(-1),
    };
  };
  await writeFile(
    `evidence/trace-${info.project.name}.json`,
    JSON.stringify(
      {
        frames: summarize(result.frames.slice(1)),
        deliveredPointerToRAF: summarize(result.preview),
      },
      null,
      2,
    ),
  );
});
