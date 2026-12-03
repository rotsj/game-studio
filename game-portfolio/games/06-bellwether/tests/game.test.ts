import { describe, it, expect } from 'vitest';
import {
  songs,
  createRun,
  advance,
  strike,
  press,
  release,
  sequence,
  beatDuration,
  medal,
  multiplier,
  nearMissSummary,
  validRun,
  songFor,
} from '../src/game';
function playPerfect(r: ReturnType<typeof createRun>) {
  for (let step = 0; step < 30000 && !['won', 'lost'].includes(r.phase); step++) {
    r = advance(r, 0.01);
    if (r.phase !== 'answer') continue;
    const notes = sequence(r),
      beat = beatDuration(r);
    for (const p of [...r.pending]) {
      const note = notes[p.note];
      if (note.hold && r.time >= p.started + note.hold * beat) r = release(r, p.pad).run;
    }
    for (const [i, n] of notes.entries())
      if (
        !r.judged.includes(i) &&
        !r.pending.some((p) => p.note === i) &&
        r.time >= (n.beat + 1) * beat &&
        r.time < (n.beat + 1) * beat + 0.08
      ) {
        if (n.chord) {
          for (const member of notes.filter((other) => other.chord && other.beat === n.beat))
            if (!r.judged.includes(notes.indexOf(member))) r = press(r, member.pad).run;
        } else if (n.hold) r = press(r, n.pad).run;
        else r = strike(r, n.pad).run;
      }
  }
  return r;
}
describe('bell scores', () => {
  it('completes every composition through all three transpositions', () => {
    for (let level = 0; level < songs.length; level++) {
      let r = createRun(level);
      for (let step = 0; step < 30000 && !['won', 'lost'].includes(r.phase); step++) {
        r = advance(r, 0.01);
        if (r.phase === 'answer') {
          const notes = sequence(r),
            beat = beatDuration(r);
          for (const p of [...r.pending]) {
            const note = notes[p.note];
            if (note.hold && r.time >= p.started + note.hold * beat) r = release(r, p.pad).run;
          }
          for (const [i, n] of notes.entries())
            if (
              !r.judged.includes(i) &&
              !r.pending.some((p) => p.note === i) &&
              Math.abs(r.time - (n.beat + 1) * beat) < 0.012
            ) {
              if (n.chord) {
                for (const member of notes.filter((other) => other.chord && other.beat === n.beat))
                  if (!r.judged.includes(notes.indexOf(member))) r = press(r, member.pad).run;
              } else if (n.hold) r = press(r, n.pad).run;
              else r = strike(r, n.pad).run;
            }
        }
      }
      expect(r.phase).toBe('won');
      expect(r.mistakes).toBe(0);
      expect(medal(r)).toBe(3);
      expect(r.hits).toBe(songs[level].notes.length * 3);
    }
  });
  it('judges near, late, wrong and duplicate strikes', () => {
    const r = { ...createRun(0), phase: 'answer' as const, time: beatDuration(createRun(0)) };
    expect(strike(r, 0).grade).toBe('Resonant');
    expect(strike({ ...r, time: r.time + 0.15 }, 0).grade).toBe('In time');
    expect(strike({ ...r, time: r.time + 0.3 }, 0).grade).toBe('Off beat');
    expect(strike(r, 2).run.mistakes).toBe(1);
    expect(strike(strike(r, 0).run, 0).run.hits).toBe(1);
  });
  it('fails from six missed notes, but practice remains playable', () => {
    let r = createRun(0);
    for (let i = 0; i < 2000 && r.phase !== 'lost'; i++) r = advance(r, 0.1);
    expect(r.phase).toBe('lost');
    let p = createRun(0, true);
    for (let i = 0; i < 3000 && p.phase !== 'won'; i++) p = advance(p, 0.1);
    expect(p.phase).toBe('won');
    expect(medal(p)).toBe(0);
  });
  it('clamps frame catchup and freezes terminal states', () => {
    const r = createRun(0);
    expect(advance(r, 30).time).toBe(0.1);
    const end = { ...r, phase: 'lost' as const };
    expect(advance(end, 0.1)).toBe(end);
  });
  it('restores valid state, rejects corruption, and repeats daily phrases', () => {
    expect(validRun(createRun(3))).toBe(true);
    expect(validRun({ ...createRun(3), time: Infinity })).toBe(false);
    expect(songFor(createRun(4, false, 20261130))).toEqual(songFor(createRun(4, false, 20261130)));
    for (let s = 1; s < 100; s++) {
      const song = songFor(createRun(4, false, s));
      expect(song.notes.length).toBeGreaterThan(0);
      expect(song.notes.every((n) => n.pad >= 0 && n.pad < 3)).toBe(true);
      for (const beat of new Set(song.notes.filter((n) => n.chord).map((n) => n.beat))) {
        const pads = song.notes.filter((n) => n.chord && n.beat === beat).map((n) => n.pad);
        expect(new Set(pads).size).toBe(pads.length);
      }
    }
    for (let s = 1; s <= 30; s++) {
      const daily = playPerfect(createRun(4, false, s));
      expect(daily.phase, `daily seed ${s}: ${daily.mistakes} misses`).toBe('won');
    }
  });
  it('contains six distinct rhythm families with reachable chord, hold, and mutation decisions', () => {
    expect(new Set(songs.map((song) => song.family))).toEqual(
      new Set(['pulse', 'offbeat', 'chord', 'hold', 'call-response', 'mutation']),
    );
    expect(songs.some((song) => song.notes.some((note) => note.chord))).toBe(true);
    expect(songs.some((song) => song.notes.some((note) => note.hold))).toBe(true);
    expect(songs.filter((song) => song.family === 'mutation').every((song) => song.mutation)).toBe(
      true,
    );
  });
  it('requires an authored hold duration instead of accepting a tap', () => {
    let r = { ...createRun(15), phase: 'answer' as const, time: beatDuration(createRun(15)) };
    const note = sequence(r).find((n) => n.hold)!;
    r = { ...r, time: (note.beat + 1) * beatDuration(r) };
    r = press(r, note.pad).run;
    expect(r.pending).toHaveLength(1);
    const early = release(r, note.pad);
    expect(early.grade).toBe('Released early');
    expect(early.run.mistakes).toBe(1);
    r = {
      ...createRun(15),
      phase: 'answer' as const,
      time: (note.beat + 1) * beatDuration(createRun(15)),
    };
    r = press(r, note.pad).run;
    const duration = note.hold! * beatDuration(r);
    let elapsed = 0;
    while (elapsed + 0.1 < duration) {
      r = advance(r, 0.1);
      elapsed += 0.1;
    }
    r = advance(r, duration - elapsed);
    expect(release(r, note.pad).run.hits).toBe(1);
    r = {
      ...createRun(15),
      phase: 'answer' as const,
      time: (note.beat + 1) * beatDuration(createRun(15)),
    };
    r = press(r, note.pad).run;
    for (let elapsed = 0; elapsed < duration + 0.2; elapsed += 0.1) r = advance(r, 0.1);
    expect(r.mistakes).toBe(1);
    expect(r.hits).toBe(0);
    expect(r.pending).toHaveLength(0);
  });
  it('requires chord pads within the simultaneous input window', () => {
    let r = { ...createRun(10), phase: 'answer' as const, time: beatDuration(createRun(10)) };
    const notes = sequence(r).filter((n) => n.chord && n.beat === 0);
    r = { ...r, time: beatDuration(r) };
    r = press(r, notes[0].pad).run;
    r = advance(r, 0.1);
    r = advance(r, 0.03);
    expect(press(r, notes[1].pad).grade).toBe('Add the other bell');
    r = advance(r, 0.2);
    expect(r.mistakes).toBe(2);
    r = { ...createRun(10), phase: 'answer' as const, time: beatDuration(createRun(10)) };
    r = press(r, notes[0].pad).run;
    const good = press(r, notes[1].pad);
    expect(good.run.hits).toBe(2);
    expect(good.run.pending).toHaveLength(0);
  });
  it('breaks a chord when its first pad is released before its partner arrives', () => {
    let r = { ...createRun(10), phase: 'answer' as const, time: beatDuration(createRun(10)) };
    const notes = sequence(r).filter((n) => n.chord && n.beat === 0);
    r = press(r, notes[0].pad).run;
    const broken = release(r, notes[0].pad);
    expect(broken.grade).toBe('Chord broke');
    expect(broken.run.mistakes).toBe(1);
    expect(press(broken.run, notes[1].pad).run.hits).toBe(0);
  });
  it('authors thirty distinct playable phrase fingerprints', () => {
    const fingerprint = songs.map(
      (song) =>
        `${song.tempo}|${song.beats}|${song.notes.map((n) => `${n.beat}:${n.pad}:${n.hold ?? 0}:${Number(Boolean(n.chord))}`).join(',')}`,
    );
    expect(new Set(fingerprint).size).toBe(30);
  });
  it('scales resonance multiplier, heals 1 mistake on clean rounds, and reports near-miss summary', () => {
    expect(multiplier(0)).toBe(1);
    expect(multiplier(4)).toBe(2);
    expect(multiplier(8)).toBe(3);
    expect(multiplier(14)).toBe(4);
    const r = {
      ...createRun(0),
      phase: 'answer' as const,
      judged: songs[0].notes.map((_, i) => i),
      mistakes: 2,
      roundMistakes: 0,
      time: 99,
    };
    const next = advance(r, 0.05);
    expect(next.round).toBe(1);
    expect(next.mistakes).toBe(1);
    expect(next.bonus).toBe(250);
    const lost = { ...createRun(0), round: 2, phase: 'lost' as const, judged: [0, 1, 2] };
    expect(nearMissSummary(lost)).toContain('shy of the finale');
  });
});
