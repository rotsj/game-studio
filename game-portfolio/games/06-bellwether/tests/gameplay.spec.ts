import { test, expect } from '@playwright/test';
import { songs } from '../src/game';
async function playNote(
  page: import('@playwright/test').Page,
  pad: number,
  note: { hold?: number; chord?: boolean },
  beat: number,
  pointer: number,
) {
  const bell = page.locator(`[data-pad="${pad}"]`);
  await bell.dispatchEvent('pointerdown', {
    pointerId: pointer,
    pointerType: 'touch',
    isPrimary: pointer === 1,
  });
  if (note.hold) {
    await page.clock.runFor(Math.round(note.hold * beat));
    await bell.dispatchEvent('pointerup', {
      pointerId: pointer,
      pointerType: 'touch',
      isPrimary: pointer === 1,
    });
  } else
    await bell.dispatchEvent('pointerup', {
      pointerId: pointer,
      pointerType: 'touch',
      isPrimary: pointer === 1,
    });
}
async function playChord(page: import('@playwright/test').Page, pads: number[]) {
  const bells = pads.map((p) => page.locator(`[data-pad="${p}"]`));
  await bells[0].dispatchEvent('pointerdown', {
    pointerId: 41,
    pointerType: 'touch',
    isPrimary: true,
  });
  await bells[1].dispatchEvent('pointerdown', {
    pointerId: 42,
    pointerType: 'touch',
    isPrimary: false,
  });
  await bells[1].dispatchEvent('pointerup', {
    pointerId: 42,
    pointerType: 'touch',
    isPrimary: false,
  });
  await bells[0].dispatchEvent('pointerup', {
    pointerId: 41,
    pointerType: 'touch',
    isPrimary: true,
  });
}
test('three precisely returned phrases earn a chime; missed notes end a retry', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  await page.screenshot({ path: 'screenshots/01-title.png' });
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('game-board')).toBeVisible();
  const beat = 60000 / songs[0].tempo;
  for (let round = 0; round < 3; round++) {
    for (let n = 0; n < 200; n++) {
      if ((await page.locator('#phase').textContent()) === 'Return the phrase') break;
      await page.clock.runFor(100);
    }
    if (round === 0) {
      await page.clock.runFor(150);
      await page.screenshot({ path: 'screenshots/02-onboarding.png' });
    }
    let elapsed = 0;
    for (let index = 0; index < songs[0].notes.length; index++) {
      const note = songs[0].notes[index];
      if (
        note.chord &&
        index > 0 &&
        songs[0].notes[index - 1].chord &&
        songs[0].notes[index - 1].beat === note.beat
      )
        continue;
      const target = (note.beat + 1) * beat;
      await page.clock.runFor(Math.round(target - elapsed));
      elapsed = target;
      if (note.chord) {
        const group = songs[0].notes.filter((n) => n.chord && n.beat === note.beat);
        await playChord(
          page,
          group.map((member) => (member.pad + round) % 3),
        );
      } else await playNote(page, (note.pad + round) % 3, note, beat, 1);
      if (round === 1 && index === 2) {
        await page.screenshot({ path: 'screenshots/03-gameplay.png' });
      }
      if (note.hold) elapsed += note.hold * beat;
    }
    await page.clock.runFor(Math.ceil((songs[0].beats + 2) * beat - elapsed) + 100);
  }
  await expect(page.locator('[data-action=next]')).toBeVisible();
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!).unlocked),
  ).toBe(1);
  await page.screenshot({ path: `evidence/${info.project.name}-victory.png`, fullPage: true });
  await page.locator('[data-action=next]').click();
  await page.screenshot({ path: `evidence/${info.project.name}-progression.png`, fullPage: true });
  await page.clock.runFor(45000);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('bellwether-save')!).run.phase),
  ).toBe('lost');
  await page.screenshot({ path: `evidence/${info.project.name}-failure.png`, fullPage: true });
  await page.screenshot({ path: 'screenshots/04-gameover.png' });
});
test('early, chord/hold middle, and mutation late phrases are selectable and played from the UI', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.addInitScript(() =>
    localStorage.setItem(
      'bellwether-save',
      JSON.stringify({
        version: 4,
        unlocked: 29,
        medals: Array(30).fill(0),
        best: Array(30).fill(0),
        run: null,
        settings: { music: false, sfx: false, reducedMotion: true },
        offset: 0,
        tutorial: true,
        performances: 0,
      }),
    ),
  );
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  for (const level of [0, 10, 15, 25]) {
    await page.locator(`[data-song="${level}"]`).click();
    await page.getByTestId('new-game').click();
    await expect(page.getByTestId('game-board')).toBeVisible();
    for (let tick = 0; tick < 100; tick++) {
      if ((await page.locator('#phase').textContent()) === 'Return the phrase') break;
      await page.clock.runFor(100);
    }
    const beat = 60000 / songs[level].tempo;
    for (let round = 0; round < 3; round++) {
      let elapsed = 0;
      for (let index = 0; index < songs[level].notes.length; index++) {
        const note = songs[level].notes[index];
        if (
          note.chord &&
          index > 0 &&
          songs[level].notes[index - 1].chord &&
          songs[level].notes[index - 1].beat === note.beat
        )
          continue;
        const target = (note.beat + 1) * beat;
        await page.clock.runFor(Math.round(target - elapsed));
        elapsed = target;
        const pad =
          (note.pad + round + (songs[level].family === 'mutation' && round === 2 ? 1 : 0)) % 3;
        if (note.chord) {
          const group = songs[level].notes.filter((n) => n.chord && n.beat === note.beat);
          await playChord(
            page,
            group.map(
              (member) =>
                (member.pad + round + (songs[level].family === 'mutation' && round === 2 ? 1 : 0)) %
                3,
            ),
          );
        } else await playNote(page, pad, note, beat, 1);
        if (note.hold) elapsed += note.hold * beat;
      }
      await page.clock.runFor(Math.ceil((songs[level].beats + 2) * beat - elapsed) + 100);
      if (round < 2)
        for (let tick = 0; tick < 100; tick++) {
          if ((await page.locator('#phase').textContent()) === 'Return the phrase') break;
          await page.clock.runFor(100);
        }
    }
    await expect(page.locator('[data-testid=restart]')).toBeVisible();
    const completed = await page.evaluate(
      () => JSON.parse(localStorage.getItem('bellwether-save')!).run,
    );
    expect(completed.phase).toBe('won');
    expect(completed.mistakes).toBe(0);
    expect(completed.hits).toBe(songs[level].notes.length * 3);
    await page.screenshot({
      path: `evidence/${info.project.name}-phrase-${level}.png`,
      fullPage: true,
    });
    await page.locator('[data-action=menu]').click();
  }
  expect(errors).toEqual([]);
});
test('holds need a release at their tail and chord pads need the same judgement window', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() =>
    localStorage.setItem(
      'bellwether-save',
      JSON.stringify({
        version: 4,
        unlocked: 29,
        medals: Array(30).fill(0),
        best: Array(30).fill(0),
        run: null,
        settings: { music: false, sfx: false, reducedMotion: true },
        offset: 0,
        tutorial: true,
        performances: 0,
      }),
    ),
  );
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.goto('/');
  async function answer() {
    for (let i = 0; i < 100; i++) {
      if ((await page.locator('#phase').textContent()) === 'Return the phrase') return;
      await page.clock.runFor(100);
    }
    throw new Error('answer phase did not arrive');
  }
  await page.locator('[data-song="15"]').click();
  await page.getByTestId('new-game').click();
  await answer();
  const hold = songs[15].notes.find((n) => n.hold)!;
  const holdBeat = 60000 / songs[15].tempo;
  await page.clock.runFor(Math.round((hold.beat + 1) * holdBeat));
  const held = page.locator(`[data-pad="${hold.pad}"]`);
  await held.dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', isPrimary: true });
  await page.clock.runFor(100);
  await held.dispatchEvent('pointerup', { pointerId: 11, pointerType: 'touch', isPrimary: true });
  await expect(page.locator('#grade')).toContainText('Released early');
  await page.getByTestId('pause').click();
  await page.locator('[data-action="menu"]').click();
  await page.locator('[data-song="10"]').click();
  await page.getByTestId('new-game').click();
  await answer();
  const chord = songs[10].notes.filter((n) => n.chord && n.beat === 0),
    chordBeat = 60000 / songs[10].tempo;
  await page.clock.runFor(Math.round(chordBeat));
  await page
    .locator(`[data-pad="${chord[0].pad}"]`)
    .dispatchEvent('pointerdown', { pointerId: 21, pointerType: 'touch', isPrimary: true });
  await page.clock.runFor(150);
  await page
    .locator(`[data-pad="${chord[1].pad}"]`)
    .dispatchEvent('pointerdown', { pointerId: 22, pointerType: 'touch', isPrimary: false });
  await expect(page.locator('#grade')).not.toHaveText('Resonant');
  await page.getByTestId('pause').click();
  await page.locator('[data-testid="restart"]').click();
  await answer();
  await page.clock.runFor(Math.round(chordBeat));
  await playChord(
    page,
    chord.map((n) => n.pad),
  );
  expect(Number(await page.locator('#score').textContent())).toBeGreaterThan(100);
});
