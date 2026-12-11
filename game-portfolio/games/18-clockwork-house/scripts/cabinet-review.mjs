import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { newGame, solve, ACTIONS, clone, act, keyOf } from '../src/rules.ts';

const [port, stage = 'final'] = process.argv.slice(2);
const url = 'http://127.0.0.1:' + port;
const out = 'evidence/remaster/' + stage;
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  ...(stage === 'final'
    ? { recordVideo: { dir: out, size: { width: 390, height: 844 } } }
    : {}),
});
const page = await context.newPage();
const board = () =>
  page.locator('canvas[data-ready=true]').waitFor({ timeout: 40000 });
const press = (a) => page.locator('[data-input="' + a + '"]').click();
const shot = (name) => page.screenshot({ path: out + '/' + name + '.png' });
const rooms = JSON.parse(await fs.readFile('src/rooms.json', 'utf8'));
await page.goto(url);
await page.getByTestId('new-game').click();
await board();
await press('right');
await page.getByTestId('pause').click();
await shot('pause');
await page.getByTestId('resume').click();
await board();
await page.getByTestId('undo').click();
for (const a of solve(newGame(rooms[0]))) await press(a);
await page.getByTestId('result').waitFor();
await page
  .locator('.dollhouse')
  .evaluate((cabinet) =>
    Promise.all(
      cabinet
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    ),
  );
await shot('escaped');
const video = page.video();
if (video) {
  await page.close();
  await video.saveAs(out + '/first-escape.webm');
  await video.delete();
}
const late = await context.newPage();
await late.goto(url);
const room = rooms[59],
  initial = newGame(room, 'workshop');
const save = JSON.parse(
  await fs.readFile('tests/fixtures/before-room-01.json', 'utf8'),
);
delete save.kernelCheckpoint;
Object.assign(save, {
  run: initial,
  seen: true,
  recorded: false,
  unlocked: 59,
  settings: { music: false, sfx: false, reducedMotion: true },
});
await late.evaluate(
  (value) =>
    localStorage.setItem('clockwork-house-save', JSON.stringify(value)),
  save,
);
await late.reload();
await late.getByTestId('continue').click();
await late.locator('canvas[data-ready=true]').waitFor();
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [440, 956],
  [1280, 720],
  [1440, 900],
]) {
  await late.setViewportSize({ width, height });
  await late.waitForTimeout(170);
  await late.screenshot({ path: out + '/workshop-' + width + '.png' });
}
await late.setViewportSize({ width: 390, height: 844 });
await late.locator('[data-action=view]').click();
await late.screenshot({ path: out + '/plan.png' });
await late.locator('[data-action=view]').click();
const queue = [{ s: initial, route: [] }],
  seen = new Set();
let capture;
for (let i = 0; i < queue.length && !capture && i < 5000; i++) {
  const { s, route } = queue[i];
  for (const a of ACTIONS) {
    const next = clone(s);
    if (!act(next, a, false)) continue;
    if (next.status === 'lost') {
      capture = [...route, a];
      break;
    }
    if (next.status === 'won' || seen.has(keyOf(next))) continue;
    seen.add(keyOf(next));
    queue.push({ s: next, route: [...route, a] });
  }
}
if (!capture) throw Error('Missing capture route');
for (const a of capture) await late.locator('[data-input="' + a + '"]').click();
await late.getByTestId('result').waitFor();
await late.screenshot({ path: out + '/capture.png' });
const extraVideo = late.video();
await late.close();
if (extraVideo) await extraVideo.delete();
await context.close();
await browser.close();
