import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { STAGES, apply, freshBoard, solve } from '../src/rules.ts';

const name = process.argv[2] ?? 'chromium';
assert(['chromium', 'webkit'].includes(name));
const browser =
  name === 'webkit'
    ? await webkit.launch({ env: { ...process.env, GST_AUDIO_SINK: 'fakesink' } })
    : await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--mute-audio'] });
try {
  const page = await browser.newPage({
    viewport: { width: 440, height: 956 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const tap = async (selector) => {
    const [x, y] = await page.locator(selector).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    });
    await page.touchscreen.tap(x, y);
  };
  await page.goto(process.env.JUNCTION_REVIEW_URL ?? 'http://127.0.0.1:4336');
  await tap('[data-a=new]');
  let commands = 0;
  for (const service of STAGES) {
    let expected = freshBoard(service);
    for (const a of solve(service)) {
      await tap(a.kind === 'toggle' ? `[data-l="${a.lever}"]` : `.actions [data-a="${a.kind}"]`);
      expected = apply(service, expected, a).board;
      const actual = await page.evaluate(() => window.__junction.state().save.active.board);
      const observation = (board) => ({
        node: board.node,
        moves: board.moves,
        levers: board.levers,
        score: board.score,
        failure: board.failure,
      });
      assert.deepEqual(
        observation(actual),
        observation(expected),
        `Service ${service.id + 1}, ${a.kind}, beat ${expected.moves}`,
      );
      commands++;
    }
    await tap('[data-a=claim]');
  }
  assert.equal(await page.evaluate(() => window.__junction.state().view), 'ending');
  console.log(`${name}: 48 services, ${commands} real touch commands matched the rules.`);
} finally {
  await browser.close();
}
