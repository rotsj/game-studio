import { test, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { cargo, fallback, start, steer, step, type Save } from '../src/rules';
import { decision } from './policy';
// @ts-expect-error The scope builder is a Node ESM verification script.
import { assemble } from '../scripts/scoped-server.mjs';

test('installed Silt register, sound archive and late bank survive an offline reopen', async ({
  page,
  context,
}, info) => {
  test.setTimeout(150000);
  const site = await assemble();
  const errors: string[] = [];
  const files: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (req) => files.push(req.url()));
  const violations: string[] = [];
  await page.exposeFunction('recordPolicyViolation', (name: string) => violations.push(name));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as unknown as { recordPolicyViolation(name: string): void }).recordPolicyViolation(
        e.violatedDirective,
      );
    });
  });
  try {
    await page.goto(site.url);
    await page.getByTestId('new-game').waitFor();
    const menuBytes = site.bytes();
    await page.getByTestId('new-game').click();
    await page.getByTestId('game-board').press('ArrowRight');
    const firstSteerBytes = site.bytes();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const installBytes = site.bytes();
    expect(firstSteerBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
    await writeFile(
      '.cache/cold-' + info.project.name + '.json',
      JSON.stringify({ menuBytes, firstSteerBytes, installBytes }),
    );
    await page.getByTestId('pause').click();
    const saved = fallback();
    saved.unlocked = 4;
    saved.seen = true;
    saved.settings = { sfx: false, music: false, reducedMotion: true };
    const run = start(4, 4);
    while (run.depth < 162) {
      steer(run, decision(run).target);
      step(run);
    }
    expect(cargo(run)).toBeGreaterThan(0);
    saved.run = run;
    await page.addInitScript((save) => {
      if (sessionStorage.getItem('restored-silt-fixture')) return;
      sessionStorage.setItem('restored-silt-fixture', '1');
      localStorage.setItem('brine-brass-save', JSON.stringify(save));
    }, saved);
    await context.setOffline(true);
    await page.goto(site.url + '?renderer=canvas');
    await page.clock.install({ time: new Date('2026-03-01T10:00:00') });
    await page.clock.pauseAt(new Date('2026-03-01T10:00:01'));
    await page.getByTestId('continue').click();
    await expect(page.locator('.sea-plates')).toHaveAttribute('data-renderer', 'canvas');
    await page.clock.runFor(64);
    await page.screenshot({
      path: `evidence/remaster/final/${info.project.name}-offline-silt.png`,
    });
    await page.locator('.hold-drawer summary').click();
    await expect(page.locator('#hold-list')).toContainText('brass');
    await page.locator('.hold-drawer summary').click();
    const depths = await page.evaluate(
      () => (window as unknown as { __brine: { state(): Save } }).__brine.state().run!.depth,
    );
    expect(depths).toBe(run.depth);
    const decoded = await page.evaluate(async () => {
      const ctx = new AudioContext();
      const names = (await fetch('./sound/cues.json').then((r) => r.json())) as Record<
        string,
        { samples: number; channels: number; rate: number }
      >;
      try {
        for (const [name, rec] of Object.entries(names)) {
          const buff = await ctx.decodeAudioData(
            await (await fetch('./sound/' + name + '.m4a')).arrayBuffer(),
          );
          // GStreamer's WPE decoder expands a mono AAC track into identical
          // left and right channels. Verify that expansion sample for sample.
          const right = buff.numberOfChannels === 2 ? buff.getChannelData(1) : null;
          const monoPair =
            rec.channels === 1 &&
            right &&
            buff
              .getChannelData(0)
              .every((sample, index) => Math.abs(sample - right[index]) < 0.00001);
          if (
            (!monoPair && buff.numberOfChannels !== rec.channels) ||
            Math.abs(buff.duration - rec.samples / rec.rate) > 0.06
          )
            throw Error('Incorrect ' + name);
        }
        return Object.keys(names).length;
      } finally {
        await ctx.close();
      }
    });
    expect(decoded).toBe(22);
    await page.getByTestId('surface').click();
    // Unheld reel always cools. Advance the real 100ms interpreter to the deck.
    await page.clock.runFor(Math.ceil(run.depth / 0.4) * 100 + 250);
    await page.getByTestId('bank').click();
    const bank = await page.locator('#app').getAttribute('data-last-bank');
    expect(Number(bank)).toBeGreaterThan(0);
    await page.reload();
    await expect(page.getByTestId('continue')).toHaveCount(0);
    const restored = await page.evaluate(
      () => JSON.parse(localStorage.getItem('brine-brass-save')!) as Save,
    );
    expect(restored.credits).toBe(saved.credits + Number(bank));
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
    expect(files.filter((s) => s.startsWith('http') && !s.startsWith(site.url))).toEqual([]);
    await mkdir('evidence/remaster/final', { recursive: true });
    await writeFile(
      `evidence/remaster/final/scope-${info.project.name}.json`,
      JSON.stringify(
        {
          menuBytes,
          firstSteerBytes,
          installBytes,
          decoded,
          bank,
          depth: run.depth,
          cargo: cargo(run),
        },
        null,
        2,
      ),
    );
  } finally {
    await context.setOffline(false);
    await site.close();
  }
});
