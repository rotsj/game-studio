import library from '../grid-library.json' with { type: 'json' };
import lexicon from '../lexicon.json' with { type: 'json' };
import common from '../common-words.json' with { type: 'json' };
import campaignLayouts from '../campaign-layouts.json' with { type: 'json' };
import { DeterministicPRNG } from '@nullbound/core';
import { isPuzzleTopologyConnected, puzzleTopology, regionsAreConnected } from './topology';
export type Grid = { width: number; height: number; answer: string[]; slots: number[][] };
export type Region = { cells: number[]; letters: string[] };
export type Puzzle = {
  id: number;
  seed: number;
  mode: 'campaign' | 'daily' | 'remix' | 'sprint';
  family: number;
  title: string;
  width: number;
  height: number;
  answer: string[];
  slots: number[][];
  regions: Region[];
  anchors: Record<number, string>;
  mirrors: [number, number][];
  restrictions: Record<number, 'vowel' | 'consonant'>;
};
export type Weave = {
  version: 1;
  puzzle: Puzzle;
  board: string[];
  selected: number;
  status: 'playing' | 'won' | 'lost';
  moves: number;
  hints: number;
  checks: number;
  seconds: number;
  history: string[][];
  notes: Record<number, string[]>;
  message: string;
  mistakes: number[];
  pencil: boolean;
  /** Points are permanently banked when a newly completed dictionary word is made. */
  score: number;
  combo: number;
  bestCombo: number;
  /** Slot indexes already scored, including words later corrected. */
  rewarded: number[];
  /** Awarded only on a successful finish for unused moves. */
  bonus: number;
  /** Migration-only grace for saves made before stages had a move budget. */
  budgetAllowance: number;
};
export type StageRule = {
  name: string;
  slack: number;
  wordMultiplier: number;
  crossingBonus: number;
  description: string;
};
export const FAMILIES = [
  {
    name: 'First Threads',
    rule: 'Every colored region supplies exactly the letters its cells need. Every across and down run must be a word.',
    mark: 'I',
  },
  {
    name: 'Cross Stitch',
    rule: 'Long and short words cross. Use a nearly complete word to constrain another region.',
    mark: 'II',
  },
  {
    name: 'Silver Rivets',
    rule: 'Riveted letters are fixed clues. Their letters are already counted in the region bank.',
    mark: 'III',
  },
  {
    name: 'Mirrorwork',
    rule: 'Cells bearing the same mirror number must hold the same letter, even across distant regions.',
    mark: 'IV',
  },
  {
    name: 'Vowel Garden',
    rule: 'Dotted cells need A, E, I, O or U. Striped cells need a consonant; Y counts as a consonant.',
    mark: 'V',
  },
  {
    name: 'Masterweaves',
    rule: 'Large spools, anchors, mirror pairs and vowel marks combine. Any dictionary-valid weave satisfying every clue is accepted.',
    mark: 'VI',
  },
];
export const DICTIONARY = new Set<string>(lexicon),
  COMMON = new Set<string>(common);
/** A three-beat loom rhythm repeats through each book, while later books narrow the spare thread. */
export function stageRule(puzzle: Puzzle): StageRule {
  const variant = puzzle.id % 3;
  const names = ['Open Shed', 'Tight Warp', 'High Tension'];
  const descriptions = [
    'A generous loom: finish words cleanly and carry spare thread onward.',
    'A close weave: completed crossings are worth more, but spare thread is scarce.',
    'A taut weave: make long chains before every last stitch is spent.',
  ];
  return {
    name: names[variant],
    slack: Math.max(1, [5, 3, 2][variant] - Math.floor(puzzle.family / 2)),
    wordMultiplier: 1 + variant + Math.floor(puzzle.family / 3),
    crossingBonus: 20 + variant * 15 + puzzle.family * 5,
    description: descriptions[variant],
  };
}
export function moveBudget(puzzle: Puzzle) {
  return puzzle.answer.filter((letter, i) => letter !== '#' && !puzzle.anchors[i]).length + stageRule(puzzle).slack;
}
export function remaining(w: Weave) {
  return Math.max(0, moveBudget(w.puzzle) + w.budgetAllowance - w.moves);
}
export function completedWords(w: Weave) {
  return w.puzzle.slots
    .map((slot, index) => ({ index, slot, word: slot.map((i) => w.board[i]).join('') }))
    .filter(({ slot, word }) => slot.every((i) => !!w.board[i]) && DICTIONARY.has(word));
}
function hasCompletedContradiction(w: Weave) {
  return w.puzzle.slots.some((slot) => {
    const word = slot.map((i) => w.board[i]).join('');
    return slot.every((i) => !!w.board[i]) && !DICTIONARY.has(word);
  });
}
function shuffle<T>(xs: T[], prng: DeterministicPRNG) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = prng.nextInt(0, i);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}
const grids = library as Grid[];
function campaignGrids() {
  const used = new Set<number>(),
    chosen: Grid[] = [];
  for (let family = 0; family < 6; family++) {
    const wanted = grids
      .map((g, i) => ({ g, i }))
      .filter(
        ({ g, i }) =>
          !used.has(i) &&
          (family === 0
            ? g.width === 3 && g.height === 3
            : family === 1
              ? g.width !== g.height
              : family === 2
                ? g.width === 4 && g.height === 4
                : family === 3
                  ? g.width === 5 && g.answer[5] === '#'
                  : family === 4
                    ? g.width === 5 && g.answer[5] !== '#'
                    : g.width >= 4),
      );
    if (family === 5) wanted.sort((a, b) => b.g.width - a.g.width || b.g.height - a.g.height);
    if (wanted.length < 20)
      throw Error(`Not enough unique grids for family ${family}: ${wanted.length}`);
    for (const { g, i } of wanted.slice(0, 20)) {
      used.add(i);
      chosen.push(g);
    }
  }
  return chosen;
}
export const CAMPAIGN_GRIDS = campaignGrids();
const CAMPAIGN_LAYOUTS = campaignLayouts as Puzzle[];
export function makePuzzle(id = 0, seed = 0, mode: Puzzle['mode'] = 'campaign', suppliedPrng?: DeterministicPRNG): Puzzle {
  id = Math.max(0, Math.min(119, Math.floor(id)));
  // Campaign constraints are authored content. They intentionally retain their
  // historical exact layout while generated modes use the kernel random stream.
  if (mode === 'campaign' && seed === 0) return structuredClone(CAMPAIGN_LAYOUTS[id]);
  const family = Math.floor(id / 20),
    g = structuredClone(CAMPAIGN_GRIDS[id]),
    prng = suppliedPrng ?? new DeterministicPRNG((seed + id * 7919 + 67) >>> 0),
    topology = puzzleTopology(g),
    neighbors = (cell: number) => (topology.adjacency.get(`cell:${cell}`) ?? []).map(id => Number(id.slice(5))),
    available = new Set(g.answer.map((c, i) => (c !== '#' ? i : -1)).filter((i) => i >= 0)),
    regions: Region[] = [];
  while (available.size) {
    const start = shuffle([...available], prng)[0],
      cells = [start],
      size =
        family < 2
          ? prng.nextInt(2, 3)
          : family === 5
            ? prng.nextInt(4, 6)
            : prng.nextInt(3, 4);
    available.delete(start);
    while (cells.length < size) {
      const candidates = [
        ...new Set(cells.flatMap(neighbors).filter((i) => available.has(i))),
      ];
      if (!candidates.length) break;
      const next = shuffle(candidates, prng)[0];
      cells.push(next);
      available.delete(next);
    }
    regions.push({
      cells: cells.sort((a, b) => a - b),
      letters: cells.map((i) => g.answer[i]).sort(),
    });
  }
  // Absorb isolated one-cell spools into a neighboring region, so the bank does not simply reveal every cell.
  for (let i = regions.length - 1; i >= 0; i--)
    if (regions[i].cells.length === 1) {
      const cell = regions[i].cells[0],
        near = neighbors(cell);
      const target = regions.find(
        (r, j) => j !== i && r.cells.some((n) => near.includes(n)) && r.cells.length < 7,
      );
      if (target) {
        target.cells.push(cell);
        target.cells.sort((a, b) => a - b);
        target.letters.push(g.answer[cell]);
        target.letters.sort();
        regions.splice(i, 1);
      }
    }
  const active = g.answer.map((c, i) => (c !== '#' ? i : -1)).filter((i) => i >= 0),
    anchors: Record<number, string> = {};
  const anchorCount = family === 0 ? 2 : family === 2 ? 2 : family === 5 ? 1 : family === 1 ? 1 : 0;
  for (const i of shuffle([...active], prng).slice(0, anchorCount)) anchors[i] = g.answer[i];
  const mirrors: [number, number][] = [];
  if (family === 3 || family === 5) {
    const used = new Set<number>();
    const pairs = shuffle(
      active.flatMap((a) =>
        active
          .filter((b) => b > a && g.answer[a] === g.answer[b] && Math.abs(a - b) > g.width)
          .map((b) => [a, b] as [number, number]),
      ),
      prng,
    );
    for (const pair of pairs)
      if (pair.every((i) => !used.has(i))) {
        mirrors.push(pair);
        pair.forEach((i) => used.add(i));
        if (mirrors.length === (family === 5 ? 3 : 2)) break;
      }
  }
  const restrictions: Record<number, 'vowel' | 'consonant'> = {};
  if (family >= 4)
    for (const i of shuffle([...active], prng).slice(0, family === 5 ? 4 : 5))
      restrictions[i] = 'AEIOU'.includes(g.answer[i]) ? 'vowel' : 'consonant';
  const puzzle = {
    id,
    seed,
    mode,
    family,
    title: `${FAMILIES[family].name} · ${(id % 20) + 1}`,
    width: g.width,
    height: g.height,
    answer: g.answer,
    slots: g.slots,
    regions,
    anchors,
    mirrors,
    restrictions,
  };
  if (!isPuzzleTopologyConnected(puzzle) || !regionsAreConnected(puzzle))
    throw Error(`Generated an invalid Wordweft topology for ${id}/${seed}`);
  return puzzle;
}
export function createWeave(puzzle = makePuzzle()): Weave {
  const board = puzzle.answer.map((c, i) => (c === '#' ? '#' : (puzzle.anchors[i] ?? '')));
  return {
    version: 1,
    puzzle,
    board,
    selected: board.findIndex((c, i) => c !== '#' && !puzzle.anchors[i]),
    status: 'playing',
    moves: 0,
    hints: 0,
    checks: 0,
    seconds: 0,
    history: [],
    notes: {},
    message: 'Touch a cell, then choose a letter from its spool.',
    mistakes: [],
    pencil: false,
    score: 0,
    combo: 0,
    bestCombo: 0,
    rewarded: [],
    bonus: 0,
    budgetAllowance: 0,
  };
}
export function regionOf(p: Puzzle, cell: number) {
  return p.regions.findIndex((r) => r.cells.includes(cell));
}
export function bank(w: Weave, cell = w.selected) {
  const r = w.puzzle.regions[regionOf(w.puzzle, cell)];
  if (!r) return [];
  const available = r.letters.slice();
  for (const i of r.cells)
    if (i !== cell && w.board[i]) {
      const n = available.indexOf(w.board[i]);
      if (n >= 0) available.splice(n, 1);
    }
  return available;
}
export function select(w: Weave, cell: number) {
  if (w.status !== 'playing' || cell < 0 || cell >= w.board.length || w.board[cell] === '#')
    return false;
  w.selected = cell;
  w.mistakes = [];
  return true;
}
function breakCombo(w: Weave) {
  w.combo = 0;
}
function finishMove(w: Weave, reward = true) {
  // A fully written non-word is a snag in the loom: no chain can continue through it.
  if (hasCompletedContradiction(w)) {
    breakCombo(w);
    reward = false;
  }
  const completed = completedWords(w);
  for (const { index, slot } of completed) {
    if (w.rewarded.includes(index)) continue;
    // A hint, check, or move made while a contradiction exists settles any completed
    // words without scoring them, so assisted words cannot be scored later.
    w.rewarded.push(index);
    if (!reward) continue;
    w.combo++;
    w.bestCombo = Math.max(w.bestCombo, w.combo);
    const crossings = slot.filter((cell) => w.puzzle.slots.filter((candidate) => candidate.includes(cell)).length > 1).length;
    w.score += 100 * stageRule(w.puzzle).wordMultiplier * w.combo + crossings * stageRule(w.puzzle).crossingBonus;
    w.message = `${w.combo}× weave chain — word secured.`;
  }
  const result = inspect(w);
  if (result.ok) {
    w.status = 'won';
    w.bonus = remaining(w) * 50 * stageRule(w.puzzle).wordMultiplier;
    w.score += w.bonus;
    w.message = `Weave sealed. ${remaining(w)} spare stitches become a ${w.bonus} thread bonus.`;
  } else if (remaining(w) === 0) {
    w.status = 'lost';
    w.message = 'The shuttle is empty. This weave was one thread short.';
  }
}
export function put(w: Weave, letter: string, assisted = false) {
  letter = letter.toUpperCase();
  if (w.status !== 'playing' || w.puzzle.anchors[w.selected] || !bank(w).includes(letter))
    return false;
  const restriction = w.puzzle.restrictions[w.selected];
  if (restriction && (restriction === 'vowel') !== 'AEIOU'.includes(letter)) {
    w.message =
      restriction === 'vowel'
        ? 'That cell needs a vowel: A, E, I, O or U.'
        : 'That cell needs a consonant. Y counts as a consonant.';
    return false;
  }
  if (w.pencil) {
    const notes = w.notes[w.selected] ?? [];
    w.notes[w.selected] = notes.includes(letter)
      ? notes.filter((c) => c !== letter)
      : [...notes, letter].sort();
    return true;
  }
  if (w.board[w.selected] === letter) return false;
  if (w.board[w.selected]) breakCombo(w);
  w.history.push(w.board.slice());
  if (w.history.length > 120) w.history.shift();
  w.board[w.selected] = letter;
  delete w.notes[w.selected];
  w.moves++;
  w.mistakes = [];
  w.message = 'Thread placed. Across and down must both read as words.';
  finishMove(w, !assisted);
  return true;
}
export function erase(w: Weave) {
  if (w.status !== 'playing' || w.puzzle.anchors[w.selected]) return false;
  if (w.pencil) {
    delete w.notes[w.selected];
    return true;
  }
  if (!w.board[w.selected]) return false;
  w.history.push(w.board.slice());
  w.board[w.selected] = '';
  w.moves++;
  breakCombo(w);
  w.mistakes = [];
  finishMove(w, false);
  return true;
}
export function undo(w: Weave) {
  if (!w.history.length || w.status !== 'playing') return false;
  w.board = w.history.pop()!;
  w.moves++;
  breakCombo(w);
  w.mistakes = [];
  w.message = 'One stitch undone.';
  finishMove(w, false);
  return true;
}
export function inspect(w: Weave) {
  const p = w.puzzle,
    bad = new Set<number>(),
    reasons: string[] = [];
  if (w.board.some((c) => c === '')) reasons.push('Some cells are still empty.');
  for (const [i, c] of Object.entries(p.anchors))
    if (w.board[Number(i)] !== c) {
      bad.add(Number(i));
      reasons.push('A fixed rivet changed.');
    }
  for (const r of p.regions) {
    const filled = r.cells
      .map((i) => w.board[i])
      .filter(Boolean)
      .sort()
      .join('');
    if (r.cells.every((i) => w.board[i]) && filled !== r.letters.join('')) {
      r.cells.forEach((i) => bad.add(i));
      reasons.push('A spool uses the wrong letters.');
    }
  }
  for (const slot of p.slots) {
    const word = slot.map((i) => w.board[i]).join('');
    if (slot.every((i) => w.board[i]) && !DICTIONARY.has(word)) {
      slot.forEach((i) => bad.add(i));
      reasons.push(`${word} is not in the offline dictionary.`);
    }
  }
  for (const [a, b] of p.mirrors)
    if (w.board[a] && w.board[b] && w.board[a] !== w.board[b]) {
      bad.add(a);
      bad.add(b);
      reasons.push('A mirror pair has different letters.');
    }
  for (const [key, type] of Object.entries(p.restrictions)) {
    const i = Number(key);
    if (w.board[i] && (type === 'vowel') !== 'AEIOU'.includes(w.board[i])) {
      bad.add(i);
      reasons.push('A marked cell has the wrong letter kind.');
    }
  }
  return { ok: reasons.length === 0, bad: [...bad], reasons: [...new Set(reasons)] };
}
export function check(w: Weave) {
  if (w.status !== 'playing') return w.status === 'won';
  const result = inspect(w);
  w.checks++;
  w.moves++;
  breakCombo(w);
  w.mistakes = result.bad;
  if (result.ok) {
    w.status = 'won';
    w.bonus = remaining(w) * 50 * stageRule(w.puzzle).wordMultiplier;
    w.score += w.bonus;
    w.message = `Weave sealed. ${remaining(w)} spare stitches become a ${w.bonus} thread bonus.`;
    return true;
  }
  w.message = result.reasons.slice(0, 2).join(' ');
  finishMove(w, false);
  return false;
}
// Constraint solver: accepts any dictionary solution. It does not compare proposed words to the authored answer.
const byLength = new Map<number, string[]>();
for (const word of lexicon) {
  const n = word.length;
  if (!byLength.has(n)) byLength.set(n, []);
  byLength.get(n)!.push(word);
}
export function solve(p: Puzzle, starting?: string[], limit = 2, nodeLimit = 100000) {
  const board = starting
      ? starting.slice()
      : p.answer.map((c, i) => (c === '#' ? '#' : (p.anchors[i] ?? ''))),
    solutions: string[][] = [],
    regionIndex = board.map((_, i) => regionOf(p, i));
  let nodes = 0,
    exhausted = false;
  const allowed = (i: number, c: string) => {
    const r = p.restrictions[i];
    if (r && (r === 'vowel') !== 'AEIOU'.includes(c)) return false;
    if (p.anchors[i] && p.anchors[i] !== c) return false;
    for (const [a, b] of p.mirrors) {
      const other = i === a ? b : i === b ? a : -1;
      if (other >= 0 && board[other] && board[other] !== c) return false;
    }
    return true;
  };
  function fits(slot: number[], word: string) {
    const use = new Map<number, Record<string, number>>();
    for (let j = 0; j < slot.length; j++) {
      const i = slot[j],
        c = word[j];
      if (board[i]) {
        if (board[i] !== c) return false;
        continue;
      }
      if (!allowed(i, c)) return false;
      const ri = regionIndex[i];
      if (!use.has(ri)) {
        const counts: Record<string, number> = {};
        for (const letter of p.regions[ri].letters) counts[letter] = (counts[letter] ?? 0) + 1;
        for (const cell of p.regions[ri].cells) if (board[cell]) counts[board[cell]]--;
        use.set(ri, counts);
      }
      const counts = use.get(ri)!;
      if ((counts[c] ?? 0) <= 0) return false;
      counts[c]--;
    }
    return true;
  }
  function visit() {
    if (solutions.length >= limit) return;
    if (++nodes > nodeLimit) {
      exhausted = true;
      return;
    }
    let best: { slot: number[]; words: string[] } | null = null;
    for (const slot of p.slots) {
      if (slot.every((i) => board[i])) {
        if (!DICTIONARY.has(slot.map((i) => board[i]).join(''))) return;
        continue;
      }
      const words = (byLength.get(slot.length) ?? []).filter((word) => fits(slot, word));
      if (!words.length) return;
      if (!best || words.length < best.words.length) best = { slot, words };
      if (words.length === 1) break;
    }
    if (!best) {
      const candidate = createWeave(p);
      candidate.board = board.slice();
      if (inspect(candidate).ok) solutions.push(board.slice());
      return;
    }
    for (const word of best.words) {
      const changed = best.slot.filter((i) => !board[i]);
      for (let j = 0; j < best.slot.length; j++) board[best.slot[j]] = word[j];
      visit();
      for (const i of changed) board[i] = '';
      if (solutions.length >= limit || exhausted) return;
    }
  }
  visit();
  return { solutions, nodes, exhausted };
}
export function hint(w: Weave) {
  if (w.status !== 'playing') return false;
  const solution = solve(w.puzzle, w.board, 1, 18000).solutions[0];
  if (!solution) {
    w.message =
      'This partial weave has a contradiction. Erase or undo a crossing before asking for a thread.';
    w.mistakes = inspect(w).bad;
    return false;
  }
  const cell =
    w.puzzle.anchors[w.selected] || w.board[w.selected]
      ? w.board.findIndex((c, i) => !c && !w.puzzle.anchors[i])
      : w.selected;
  w.selected = cell;
  const pencil = w.pencil;
  w.pencil = false;
  breakCombo(w);
  const placed = put(w, solution[cell], true);
  w.pencil = pencil;
  if (placed) {
    w.hints++;
    w.message = 'One compatible letter revealed. Your seal will record the hint.';
  }
  return placed;
}
export function seal(w: Weave) {
  return w.status === 'won' ? (w.hints === 0 && w.checks === 0 ? 3 : w.hints === 0 ? 2 : 1) : 0;
}
function hasValidStoredPuzzle(p: Puzzle): boolean {
  if (!p || !Number.isInteger(p.id) || p.id < 0 || p.id >= 120 || !Number.isInteger(p.seed) || p.seed < 0 || !['campaign', 'daily', 'remix', 'sprint'].includes(p.mode)) return false;
  const grid = CAMPAIGN_GRIDS[p.id];
  if (
    p.family !== Math.floor(p.id / 20) || p.title !== `${FAMILIES[p.family].name} · ${(p.id % 20) + 1}` ||
    p.width !== grid.width || p.height !== grid.height ||
    JSON.stringify(p.answer) !== JSON.stringify(grid.answer) || JSON.stringify(p.slots) !== JSON.stringify(grid.slots)
  ) return false;
  // Campaigns have an immutable, authored constraint layout. Historical
  // generated games retain their saved layout, validated structurally so a
  // PRNG upgrade never discards a legitimate daily/remix in progress.
  if (p.mode === 'campaign' && p.seed === 0) return JSON.stringify(p) === JSON.stringify(CAMPAIGN_LAYOUTS[p.id]);
  const open = new Set(p.answer.map((letter, cell) => letter === '#' ? -1 : cell).filter(cell => cell >= 0));
  const covered = new Set<number>();
  if (!Array.isArray(p.regions) || !p.regions.length) return false;
  for (const region of p.regions) {
    if (!region || typeof region !== 'object' || !Array.isArray(region.cells) || !Array.isArray(region.letters) || !region.cells.length || region.cells.length !== region.letters.length) return false;
    const localCells = new Set<number>();
    if (region.cells.some(cell => !Number.isInteger(cell) || !open.has(cell) || covered.has(cell) || localCells.has(cell) || (localCells.add(cell), false))) return false;
    region.cells.forEach(cell => covered.add(cell));
    if (JSON.stringify(region.letters) !== JSON.stringify(region.cells.map(cell => p.answer[cell]).sort())) return false;
  }
  if (covered.size !== open.size || !regionsAreConnected(p)) return false;
  const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
  if (!isPlainObject(p.anchors) || !isPlainObject(p.restrictions)) return false;
  const anchorEntries = Object.entries(p.anchors);
  const expectedAnchorCount = p.family === 0 || p.family === 2 ? 2 : p.family === 5 || p.family === 1 ? 1 : 0;
  if (anchorEntries.length !== expectedAnchorCount || anchorEntries.some(([cell, letter]) => !/^(0|[1-9]\d*)$/.test(cell) || !open.has(Number(cell)) || letter !== p.answer[Number(cell)])) return false;
  const mirrored = new Set<number>();
  const expectedMirrorCount = p.family === 3 ? 2 : p.family === 5 ? 3 : 0;
  if (!Array.isArray(p.mirrors) || p.mirrors.length !== expectedMirrorCount || p.mirrors.some(pair => !Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isInteger) || pair[0] === pair[1] || Math.abs(pair[0] - pair[1]) <= p.width || !open.has(pair[0]) || !open.has(pair[1]) || p.answer[pair[0]] !== p.answer[pair[1]] || pair.some(cell => mirrored.has(cell) || (mirrored.add(cell), false)))) return false;
  const expectedRestrictionCount = p.family === 5 ? 4 : p.family >= 4 ? 5 : 0;
  return Object.keys(p.restrictions).length === expectedRestrictionCount && Object.entries(p.restrictions).every(([cell, type]) =>
    /^(0|[1-9]\d*)$/.test(cell) && open.has(Number(cell)) && (type === 'vowel' || type === 'consonant') &&
    (type === 'vowel') === 'AEIOU'.includes(p.answer[Number(cell)]),
  );
}
export function validWeave(v: unknown): v is Weave {
  if (!v || typeof v !== 'object') return false;
  const w = v as Weave,
    p = w.puzzle;
  if (w.version !== 1 || !hasValidStoredPuzzle(p))
    return false;
  const validBoard = (b: unknown): b is string[] =>
    Array.isArray(b) &&
    b.length === p.answer.length &&
    b.every((c, i) =>
      p.answer[i] === '#' ? c === '#' : typeof c === 'string' && /^[A-Z]?$/.test(c),
    );
  return (
    validBoard(w.board) &&
    Number.isInteger(w.selected) &&
    w.selected >= 0 &&
    w.selected < w.board.length &&
    w.board[w.selected] !== '#' &&
    ['playing', 'won', 'lost'].includes(w.status) &&
    ['moves', 'hints', 'checks', 'seconds'].every(
      (k) =>
        typeof w[k as keyof Weave] === 'number' &&
        Number.isFinite(w[k as keyof Weave]) &&
        Number(w[k as keyof Weave]) >= 0,
    ) &&
    Array.isArray(w.history) &&
    w.history.length <= 120 &&
    w.history.every(validBoard) &&
    !!w.notes &&
    Object.values(w.notes).every((a) => Array.isArray(a) && a.every((c) => /^[A-Z]$/.test(c))) &&
    typeof w.message === 'string' &&
    Array.isArray(w.mistakes) &&
    w.mistakes.every((n) => Number.isInteger(n) && n >= 0 && n < w.board.length) &&
    typeof w.pencil === 'boolean' &&
    Number.isInteger(w.score) &&
    w.score >= 0 &&
    Number.isInteger(w.combo) &&
    w.combo >= 0 &&
    Number.isInteger(w.bestCombo) &&
    w.bestCombo >= w.combo &&
    Array.isArray(w.rewarded) &&
    w.rewarded.every((n) => Number.isInteger(n) && n >= 0 && n < p.slots.length) &&
    new Set(w.rewarded).size === w.rewarded.length &&
    Number.isInteger(w.bonus) &&
    w.bonus >= 0 &&
    Number.isInteger(w.budgetAllowance) &&
    w.budgetAllowance >= 0 &&
    (w.status !== 'won' || inspect(w).ok) &&
    (w.status !== 'lost' || remaining(w) === 0) &&
    (w.status === 'won'
      ? w.bonus === remaining(w) * 50 * stageRule(p).wordMultiplier
      : w.bonus === 0)
  );
}

/** Adds the progression fields to saves written before the move-budget overhaul. */
export function upgradeWeave(value: unknown): Weave | null {
  if (!value || typeof value !== 'object') return null;
  const legacy = value as Record<string, unknown>;
  const progression = ['score', 'combo', 'bestCombo', 'rewarded', 'bonus', 'budgetAllowance'];
  // Never reinterpret a partially written current save as an old save: doing so could
  // silently erase its progression fields instead of surfacing it as invalid.
  if (progression.some((key) => key in legacy)) return validWeave(legacy) ? legacy : null;
  const puzzle = legacy.puzzle;
  if (
    !puzzle ||
    typeof puzzle !== 'object' ||
    Array.isArray(puzzle) ||
    !Number.isInteger((puzzle as Puzzle).id) ||
    !Number.isInteger((puzzle as Puzzle).seed) ||
    !['campaign', 'daily', 'remix', 'sprint'].includes((puzzle as Puzzle).mode)
  )
    return null;
  if (!hasValidStoredPuzzle(puzzle as Puzzle) || !Array.isArray(legacy.board)) return null;
  const expected = puzzle as Puzzle;
  const board = legacy.board as unknown[];
  const moves = typeof legacy.moves === 'number' && Number.isFinite(legacy.moves) ? legacy.moves : 0;
  const emptyCells = expected.answer.filter(
    (letter, i) => letter !== '#' && !expected.anchors[i] && board[i] === '',
  ).length;
  const budgetAllowance = Math.max(0, Math.ceil(moves) + emptyCells - moveBudget(expected));
  const status: 'playing' | 'won' = legacy.status === 'won' ? 'won' : 'playing';
  const upgraded = {
    ...legacy,
    status,
    score: 0,
    combo: 0,
    bestCombo: 0,
    rewarded: [],
    bonus: 0,
    budgetAllowance,
  };
  if (status === 'won') {
    const w = upgraded as unknown as Weave;
    w.bonus = remaining(w) * 50 * stageRule(expected).wordMultiplier;
    w.score = w.bonus;
  }
  return validWeave(upgraded) ? upgraded : null;
}
