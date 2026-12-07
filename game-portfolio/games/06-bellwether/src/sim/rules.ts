import { DeterministicPRNG } from '@nullbound/core';

export type Family = 'pulse' | 'offbeat' | 'chord' | 'hold' | 'call-response' | 'mutation';
export type Note = { pad: number; beat: number; hold?: number; chord?: boolean };
export type Song = {
  name: string;
  tempo: number;
  beats: number;
  notes: Note[];
  family: Family;
  mutation?: string;
};
const families: Family[] = ['pulse', 'offbeat', 'chord', 'hold', 'call-response', 'mutation'];
const names = [
  'Glass Transit',
  'Neon Witness',
  'Two Against Night',
  'Static Ribbon',
  'Nocturne Reply',
  'Signal Bloom',
];
function phrase(i: number): Song {
  const family = families[Math.floor(i / 5)],
    variant = i % 5,
    beats = 8 + (variant % 3) * 4,
    tempo = 82 + Math.floor(i / 5) * 9 + variant * 2;
  const notes: Note[] = [];
  for (let b = 0; b < beats; b++) {
    const base = (b * 2 + i + variant * (b % 2)) % 3;
    if (family === 'pulse') {
      const hit = [
        b % 2 === 0,
        b % 2 === 1,
        b % 3 !== 1,
        b % 4 < 2,
        b % 3 === 0 || b === beats - 1,
      ][variant];
      if (hit) notes.push({ pad: base, beat: b });
    }
    if (family === 'offbeat') {
      const hit = [b % 2 === 1, b % 3 === 2, b % 4 === 1 || b % 4 === 2, b % 3 !== 0, b % 4 === 3][
        variant
      ];
      if (hit) notes.push({ pad: base, beat: b });
    }
    if (family === 'chord') {
      const chord = [
        b % 4 === 0,
        b % 3 === 0,
        b % 4 === 2,
        b === 0 || b === beats - 2,
        b % 5 === 1,
      ][variant];
      if (chord)
        notes.push(
          { pad: base, beat: b, chord: true },
          { pad: (base + 1 + (variant % 2)) % 3, beat: b, chord: true },
        );
      else if ([b % 2 === 1, b % 3 === 1, b % 4 === 0, b % 2 === 0, b % 3 === 2][variant])
        notes.push({ pad: base, beat: b });
    }
    if (family === 'hold') {
      const hold = [b % 4 === 0, b % 3 === 1, b % 4 === 2, b === 0 || b === beats - 3, b % 5 === 0][
        variant
      ];
      if (hold) notes.push({ pad: base, beat: b, hold: [1.5, 1, 1.25, 1.5, 1][variant] });
      else if ([b % 4 === 3, b % 3 === 0, b % 4 === 1, b % 2 === 1, b % 3 === 2][variant])
        notes.push({ pad: (base + 2) % 3, beat: b });
    }
    if (family === 'call-response') {
      const first = b < beats / 2,
        hit = first
          ? [b % 2 === 0, b % 3 === 0, b % 4 < 2, b % 3 !== 1, b % 4 === 1][variant]
          : [b % 2 === 1, b % 3 === 2, b % 4 >= 2, b % 3 === 1, b % 4 === 3][variant];
      if (hit) notes.push({ pad: (base + (first ? 0 : 1 + (variant % 2))) % 3, beat: b });
    }
    if (family === 'mutation') {
      const hit = [b % 3 !== 1, b % 4 !== 0, b % 2 === 0, b % 5 < 3, b % 3 === 1 || b % 4 === 0][
        variant
      ];
      if (hit) notes.push({ pad: (base + ([1, 2, 0, 1, 2][variant] ?? 0)) % 3, beat: b });
    }
  }
  return {
    name: `${names[Math.floor(i / 5)]} ${String(variant + 1).padStart(2, '0')}`,
    tempo,
    beats,
    notes,
    family,
    mutation: family === 'mutation' ? 'accent swaps each round' : undefined,
  };
}
export const songs = Array.from({ length: 30 }, (_, i) => phrase(i));
export type Pending = { pad: number; note: number; started: number };
export type Run = {
  version: 4;
  level: number;
  practice: boolean;
  phase: 'count' | 'listen' | 'answer' | 'won' | 'lost';
  time: number;
  round: number;
  judged: number[];
  pending: Pending[];
  score: number;
  combo: number;
  bestCombo: number;
  mistakes: number;
  roundMistakes: number;
  bonus: number;
  hits: number;
  perfect: number;
  seed: number;
  daily?: { index: number; transposition: number };
};
export function multiplier(combo: number): number {
  if (combo >= 14) return 4;
  if (combo >= 8) return 3;
  if (combo >= 4) return 2;
  return 1;
}
export function songFor(r: Run): Song {
  if (!r.seed) return songs[r.level];
  // Version-4 saves without a stored layout retain their original daily phrase.
  const s = r.seed >>> 0;
  const index = r.daily?.index ?? s % songs.length;
  const base = songs[index];
  const transposition = r.daily?.transposition ?? ((s >>> 8) % 3) + 1;
  return {
    ...base,
    name: `Daily // ${base.name}`,
    // A whole phrase moves together, preserving chord distinctness and any hold/tap overlap.
    notes: base.notes.map((n) => ({
      ...n,
      pad: (n.pad + transposition) % 3,
      beat: n.beat,
    })),
    mutation: 'seeded accent remix',
  };
}
export const createRun = (
  level: number,
  practice = false,
  seed = 0,
  prng = new DeterministicPRNG(seed),
): Run => ({
  version: 4,
  level,
  practice,
  phase: 'count',
  time: 0,
  round: 0,
  judged: [],
  pending: [],
  score: 0,
  combo: 0,
  bestCombo: 0,
  mistakes: 0,
  roundMistakes: 0,
  bonus: 0,
  hits: 0,
  perfect: 0,
  seed,
  ...(seed
    ? { daily: { index: prng.nextInt(0, songs.length - 1), transposition: prng.nextInt(1, 3) } }
    : {}),
});
export function beatDuration(r: Run) {
  return 60 / (songFor(r).tempo * (r.practice ? 0.8 : 1));
}
export function sequence(r: Run) {
  const song = songFor(r);
  return song.notes.map((n) => ({
    ...n,
    pad: (n.pad + r.round + (song.family === 'mutation' && r.round === 2 ? 1 : 0)) % 3,
  }));
}
function miss(r: Run, indices: number[], grade = 'Off beat'): { run: Run; grade: string } {
  const fresh = indices.filter((i) => !r.judged.includes(i));
  const count = fresh.length || 1;
  const run = {
    ...r,
    judged: [...r.judged, ...fresh],
    pending: r.pending.filter((p) => !fresh.includes(p.note)),
    mistakes: r.mistakes + count,
    roundMistakes: r.roundMistakes + count,
    combo: 0,
  };
  if (run.mistakes >= 6 && !run.practice) run.phase = 'lost';
  return { run, grade };
}
function score(r: Run, indices: number[], error: number): { run: Run; grade: string } {
  const perfect = error <= 0.09;
  let run = {
    ...r,
    judged: [...r.judged, ...indices],
    pending: r.pending.filter((p) => !indices.includes(p.note)),
  };
  for (const _ of indices) {
    const combo = run.combo + 1;
    const mult = multiplier(combo);
    run = {
      ...run,
      score: run.score + ((perfect ? 100 : 60) + Math.min(combo, 20) * 5) * mult,
      combo,
      bestCombo: Math.max(run.bestCombo, combo),
      hits: run.hits + 1,
      perfect: run.perfect + Number(perfect),
    };
  }
  return { run, grade: perfect ? 'Resonant' : 'In time' };
}
function candidate(r: Run, pad: number, offset: number) {
  const notes = sequence(r),
    beat = beatDuration(r);
  let note = -1,
    error = Infinity;
  for (let i = 0; i < notes.length; i++) {
    const d = Math.abs(r.time + offset - (notes[i].beat + 1) * beat);
    if (
      !r.judged.includes(i) &&
      !r.pending.some((p) => p.note === i) &&
      notes[i].pad === pad &&
      d < error
    ) {
      note = i;
      error = d;
    }
  }
  return { notes, beat, note, error };
}
/** Begins a touch. Holds remain pending until release; chord members must arrive within 120ms. */
export function press(r: Run, pad: number, offset = 0): { run: Run; grade: string } {
  if (r.phase !== 'answer')
    return { run: r, grade: r.phase === 'listen' ? 'Listen first' : 'Ready' };
  if (r.pending.some((p) => p.pad === pad)) return { run: r, grade: 'Already ringing' };
  const { notes, note, error } = candidate(r, pad, offset);
  if (error > 0.22 || note < 0) return miss(r, []);
  const n = notes[note];
  if (!n.hold && !n.chord) return score(r, [note], error);
  const pending = { pad, note, started: r.time + offset };
  if (n.hold) return { run: { ...r, pending: [...r.pending, pending] }, grade: 'Hold the bell' };
  const peers = notes.map((x, i) => ({ x, i })).filter(({ x }) => x.chord && x.beat === n.beat);
  const partner = r.pending.find(
    (p) => peers.some(({ i }) => i === p.note) && Math.abs(p.started - pending.started) <= 0.12,
  );
  if (partner)
    return score(
      { ...r, pending: [...r.pending, pending] },
      peers.map(({ i }) => i),
      error,
    );
  return { run: { ...r, pending: [...r.pending, pending] }, grade: 'Add the other bell' };
}
/** Releases a hold. A release must land within 180ms of its authored duration. */
export function release(r: Run, pad: number, offset = 0): { run: Run; grade: string } {
  const pending = r.pending.find((p) => p.pad === pad);
  if (!pending) return { run: r, grade: 'No bell held' };
  const notes = sequence(r),
    n = notes[pending.note];
  if (!n?.hold) return miss(r, [pending.note], 'Chord broke');
  const expected = n.hold * beatDuration(r),
    actual = r.time + offset - pending.started;
  const error = Math.abs(actual - expected);
  if (error > 0.18)
    return miss(r, [pending.note], actual < expected ? 'Released early' : 'Held too long');
  return score(r, [pending.note], error);
}
/** Legacy tap API. It deliberately refuses authored holds and chords. */
export function strike(r: Run, pad: number, offset = 0): { run: Run; grade: string } {
  const first = press(r, pad, offset);
  return first.grade === 'Hold the bell' || first.grade === 'Add the other bell'
    ? { run: first.run, grade: 'Hold or chord required' }
    : first;
}
export function advance(r: Run, dt: number): Run {
  if (r.phase === 'won' || r.phase === 'lost' || !Number.isFinite(dt) || dt <= 0) return r;
  const next = {
      ...r,
      time: r.time + Math.min(dt, 0.1),
      judged: [...r.judged],
      pending: [...r.pending],
    },
    beat = beatDuration(r),
    song = songFor(r);
  if (r.phase === 'count' && next.time >= 2 * beat) {
    next.time -= 2 * beat;
    next.phase = 'listen';
  } else if (r.phase === 'listen' && next.time >= (song.beats + 2) * beat) {
    next.time -= (song.beats + 2) * beat;
    next.phase = 'answer';
    next.judged = [];
    next.pending = [];
  } else if (r.phase === 'answer') {
    for (let i = 0; i < song.notes.length; i++) {
      const n = sequence(next)[i],
        held = n.hold && next.pending.some((p) => p.note === i),
        deadline = (n.beat + 1) * beat + (held ? n.hold! * beat + 0.18 : 0.22);
      if (!next.judged.includes(i) && next.time > deadline) {
        const failed = miss(next, [i]);
        Object.assign(next, failed.run);
      }
    }
    if (next.mistakes >= 6 && !r.practice) next.phase = 'lost';
    else if (next.time >= (song.beats + 2) * beat) {
      let roundBonus = 0;
      if (next.roundMistakes === 0) {
        roundBonus = 250 * (next.round + 1);
        next.score += roundBonus;
        if (next.mistakes > 0 && !next.practice) {
          next.mistakes = Math.max(0, next.mistakes - 1);
        }
      }
      next.round++;
      next.roundMistakes = 0;
      next.time = 0;
      next.judged = [];
      next.pending = [];
      if (next.round >= 3) {
        next.phase = 'won';
        if (!next.practice) {
          const spareBonus = Math.max(0, 6 - next.mistakes) * 150;
          roundBonus += spareBonus;
          next.score += spareBonus;
        }
      } else {
        next.phase = 'count';
      }
      next.bonus = roundBonus;
    }
  }
  return next;
}
export function medal(r: Run) {
  return r.phase !== 'won' || r.practice ? 0 : r.mistakes === 0 ? 3 : r.mistakes <= 2 ? 2 : 1;
}
export function nearMissSummary(r: Run): string {
  const song = songFor(r);
  const remainingInRound = Math.max(0, song.notes.length - r.judged.length);
  const remainingRounds = Math.max(0, 2 - r.round);
  const totalRemaining = remainingInRound + remainingRounds * song.notes.length;
  if (r.round === 2 && remainingInRound <= 3) {
    return `${remainingInRound === 1 ? 'Just 1 note' : `${remainingInRound} notes`} shy of the finale`;
  }
  return `Round ${r.round + 1} · ${totalRemaining} notes remaining`;
}
export function validRun(value: unknown): value is Run {
  if (!value || typeof value !== 'object') return false;
  const r = value as Run;
  return (
    r.version === 4 &&
    Number.isInteger(r.level) &&
    r.level >= 0 &&
    r.level < songs.length &&
    typeof r.practice === 'boolean' &&
    ['count', 'listen', 'answer', 'won', 'lost'].includes(r.phase) &&
    [
      'time',
      'score',
      'combo',
      'bestCombo',
      'mistakes',
      'roundMistakes',
      'bonus',
      'hits',
      'perfect',
      'seed',
      'round',
    ].every((k) => Number.isFinite(r[k as keyof Run]) && Number(r[k as keyof Run]) >= 0) &&
    Number.isInteger(r.seed) &&
    r.seed <= 0xffffffff &&
    (r.daily === undefined ||
      (!!r.daily &&
        Number.isInteger(r.daily.index) && r.daily.index >= 0 && r.daily.index < songs.length &&
        Number.isInteger(r.daily.transposition) && r.daily.transposition >= 1 && r.daily.transposition <= 3)) &&
    Number.isInteger(r.round) &&
    r.round <= 3 &&
    r.time <= 60 &&
    Array.isArray(r.judged) &&
    r.judged.length <= 40 &&
    r.judged.every((n) => Number.isInteger(n) && n >= 0 && n < songFor(r).notes.length) &&
    Array.isArray(r.pending) &&
    r.pending.length <= 3 &&
    r.pending.every(
      (p) =>
        !!p &&
        Number.isInteger(p.pad) &&
        Number.isInteger(p.note) &&
        Number.isFinite(p.started) &&
        p.pad >= 0 &&
        p.pad < 3 &&
        p.note >= 0 &&
        p.note < songFor(r).notes.length,
    )
  );
}
