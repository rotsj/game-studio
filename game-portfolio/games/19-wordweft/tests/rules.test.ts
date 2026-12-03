import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import {
  CAMPAIGN_GRIDS,
  COMMON,
  DICTIONARY,
  FAMILIES,
  bank,
  check,
  createWeave,
  erase,
  hint,
  inspect,
  makePuzzle,
  put,
  remaining,
  seal,
  select,
  solve,
  stageRule,
  undo,
  upgradeWeave,
  validWeave,
} from '../src/rules';
describe('Wordweft crossing and inventory rules', () => {
  it('ships120 different crossing fills over six families using an authored common vocabulary', () => {
    expect(CAMPAIGN_GRIDS).toHaveLength(120);
    expect(FAMILIES).toHaveLength(6);
    expect(new Set(CAMPAIGN_GRIDS.map((g) => g.answer.join(''))).size).toBe(120);
    expect(
      new Set(
        CAMPAIGN_GRIDS.map(
          (g) => `${g.width}x${g.height}:` + g.answer.map((c) => (c === '#' ? '#' : '.')).join(''),
        ),
      ).size,
    ).toBeGreaterThanOrEqual(6);
    for (const grid of CAMPAIGN_GRIDS)
      for (const slot of grid.slots) {
        const word = slot.map((i) => grid.answer[i]).join('');
        expect(COMMON.has(word), word).toBe(true);
        expect(DICTIONARY.has(word), word).toBe(true);
      }
  });
  it('all120campaigns are legally completable through the touch-input reducer', () => {
    for (let id = 0; id < 120; id++) {
      const w = createWeave(makePuzzle(id));
      for (let i = 0; i < w.board.length; i++)
        if (w.board[i] !== '#' && !w.puzzle.anchors[i]) {
          select(w, i);
          expect(put(w, w.puzzle.answer[i]), `puzzle${id}cell${i}`).toBe(true);
        }
      expect(w.status, `puzzle${id}`).toBe('won');
      expect(seal(w)).toBe(3);
      expect(validWeave(w)).toBe(true);
    }
  });
  it('independent dictionary solver discovers a solution for every campaign', () => {
    const rows = [];
    for (let id = 0; id < 120; id++) {
      const p = makePuzzle(id),
        result = solve(p, undefined, 2, 50000);
      expect(result.solutions.length, `id${id}nodes${result.nodes}`).toBeGreaterThan(0);
      rows.push({
        id,
        nodes: result.nodes,
        solutionsFound: result.solutions.length,
        exhausted: result.exhausted,
        filled: p.answer.filter((c) => c !== '#').length,
        spools: p.regions.length,
        mirrors: p.mirrors.length,
        restrictions: Object.keys(p.restrictions).length,
      });
    }
    writeFileSync('evidence/solver-audit.json', JSON.stringify(rows, null, 2));
  }, 120000);
  it('accepts an alternative dictionary-valid solution instead of comparing the stored answer', () => {
    let found = false;
    for (let id = 0; id < 120; id++) {
      const p = makePuzzle(id),
        r = solve(p, undefined, 4, 10000);
      const alternative = r.solutions.find((b) => b.join('') !== p.answer.join(''));
      if (alternative) {
        const w = createWeave(p);
        for (let i = 0; i < w.board.length; i++)
          if (w.board[i] !== '#' && !p.anchors[i]) {
            select(w, i);
            put(w, alternative[i]);
          }
        expect(w.status).toBe('won');
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  }, 30000);
  it('preserves region inventories, undo and anchor immutability', () => {
    const w = createWeave(makePuzzle(22));
    const i = w.selected,
      letters = bank(w);
    expect(put(w, 'Z')).toBe(letters.includes('Z'));
    if (w.board[i]) erase(w);
    const original = w.board.slice();
    expect(put(w, letters[0])).toBe(true);
    expect(undo(w)).toBe(true);
    expect(w.board).toEqual(original);
    const anchor = Number(Object.keys(w.puzzle.anchors)[0]);
    select(w, anchor);
    expect(erase(w)).toBe(false);
    expect(put(w, 'A')).toBe(false);
  });
  it('mirror and vowel constraints reject otherwise letter-balanced contradictions', () => {
    const m = createWeave(makePuzzle(65));
    m.board = m.puzzle.answer.slice();
    const pair = m.puzzle.mirrors[0];
    expect(pair).toBeDefined();
    m.board[pair[0]] = 'Z';
    expect(inspect(m).bad).toContain(pair[1]);
    const v = createWeave(makePuzzle(85));
    const [key, type] = Object.entries(v.puzzle.restrictions)[0];
    v.board = v.puzzle.answer.slice();
    v.board[Number(key)] = type === 'vowel' ? 'T' : 'A';
    expect(inspect(v).bad).toContain(Number(key));
  });
  it('records optional hints/checks and supports pencil notes without spending letters', () => {
    const w = createWeave(makePuzzle(3));
    const before = bank(w);
    w.pencil = true;
    put(w, before[0]);
    expect(w.board[w.selected]).toBe('');
    expect(bank(w)).toEqual(before);
    expect(w.notes[w.selected]).toContain(before[0]);
    w.pencil = false;
    expect(hint(w)).toBe(true);
    expect(w.hints).toBe(1);
    expect(check(w)).toBe(false);
    expect(w.checks).toBe(1);
  });
  it('uses a deterministic stage rhythm and turns clean crossing words into a banked chain', () => {
    const early = makePuzzle(0), later = makePuzzle(119);
    expect(stageRule(early)).toMatchObject({ name: 'Open Shed', slack: 5, wordMultiplier: 1 });
    expect(stageRule(later).name).toBe('High Tension');
    expect(stageRule(later).slack).toBeLessThan(stageRule(early).slack);
    const w = createWeave(early);
    const start = remaining(w);
    for (let i = 0; i < w.board.length; i++)
      if (!w.board[i] && !w.puzzle.anchors[i]) {
        select(w, i);
        put(w, w.puzzle.answer[i]);
      }
    expect(w.status).toBe('won');
    expect(w.score).toBeGreaterThan(0);
    expect(w.bestCombo).toBeGreaterThan(0);
    expect(w.rewarded.length).toBe(w.puzzle.slots.length);
    expect(w.bonus).toBeGreaterThan(0);
    expect(remaining(w)).toBeLessThan(start);
  });
  it('loses only when the final spare stitch is consumed and upgrades legacy saves', () => {
    const w = createWeave(makePuzzle(0));
    w.moves = w.puzzle.answer.filter((letter, i) => letter !== '#' && !w.puzzle.anchors[i]).length + stageRule(w.puzzle).slack - 1;
    const cell = w.board.findIndex((letter, i) => !letter && !w.puzzle.anchors[i]);
    select(w, cell);
    expect(put(w, bank(w)[0])).toBe(true);
    expect(w.status).toBe('lost');
    expect(remaining(w)).toBe(0);
    const legacy = createWeave(makePuzzle(1)) as unknown as Record<string, unknown>;
    delete legacy.score;
    delete legacy.combo;
    delete legacy.bestCombo;
    delete legacy.rewarded;
    delete legacy.bonus;
    delete legacy.budgetAllowance;
    expect(upgradeWeave(legacy)).not.toBeNull();
    expect(upgradeWeave([])).toBeNull();
    expect(upgradeWeave({ puzzle: [] })).toBeNull();
  });
  it('migrates completed and over-budget legacy saves without discarding progress', () => {
    const won = createWeave(makePuzzle(0)) as unknown as Record<string, unknown>;
    won.board = (won.puzzle as ReturnType<typeof makePuzzle>).answer.slice();
    won.status = 'won';
    for (const key of ['score', 'combo', 'bestCombo', 'rewarded', 'bonus', 'budgetAllowance']) delete won[key];
    const migratedWin = upgradeWeave(won)!;
    expect(migratedWin.status).toBe('won');
    expect(migratedWin.score).toBe(migratedWin.bonus);
    expect(validWeave(migratedWin)).toBe(true);

    const playing = createWeave(makePuzzle(0)) as unknown as Record<string, unknown>;
    playing.moves = 99;
    for (const key of ['score', 'combo', 'bestCombo', 'rewarded', 'bonus', 'budgetAllowance']) delete playing[key];
    const migratedPlaying = upgradeWeave(playing)!;
    const empty = migratedPlaying.board.filter((letter, i) => letter === '' && !migratedPlaying.puzzle.anchors[i]).length;
    expect(remaining(migratedPlaying)).toBeGreaterThanOrEqual(empty);

    const partialCurrent = createWeave(makePuzzle(0)) as unknown as Record<string, unknown>;
    partialCurrent.score = 'not a score';
    expect(upgradeWeave(partialCurrent)).toBeNull();
  });
  it('settles assisted words once so a later normal stitch cannot score a hint', () => {
    const w = createWeave(makePuzzle(0));
    // Leave one cell for the solver: its hint completes the entire small weave.
    const finalCell = [...w.board.keys()].reverse().find((i) => !w.board[i] && !w.puzzle.anchors[i])!;
    for (let i = 0; i < w.board.length; i++)
      if (i !== finalCell && !w.board[i] && !w.puzzle.anchors[i]) {
        select(w, i);
        put(w, w.puzzle.answer[i]);
      }
    select(w, finalCell);
    const bankedBeforeHint = w.score;
    expect(hint(w)).toBe(true);
    expect(w.status).toBe('won');
    expect(w.score).toBe(bankedBeforeHint + w.bonus);
    expect(w.rewarded).toHaveLength(w.puzzle.slots.length);
  });
  it('seeded remixes change constraints reproducibly without invalidating words', () => {
    for (let id = 0; id < 120; id += 5) {
      const a = makePuzzle(id, 177, 'remix'),
        b = makePuzzle(id, 178, 'remix');
      expect(a).toEqual(makePuzzle(id, 177, 'remix'));
      expect(a.regions).not.toEqual(b.regions);
      const w = createWeave(a);
      w.board = a.answer.slice();
      expect(inspect(w).ok).toBe(true);
    }
  });
  it('unplanned first-letter placement fails while legal deduction solves the same boards', () => {
    let failed = 0;
    for (let id = 0; id < 30; id++) {
      const w = createWeave(makePuzzle(id));
      for (let i = 0; i < w.board.length; i++)
        if (!w.board[i]) {
          select(w, i);
          const choice = bank(w)[0];
          if (choice) put(w, choice);
        }
      if (!inspect(w).ok) failed++;
      expect(solve(w.puzzle, undefined, 1).solutions.length).toBe(1);
    }
    expect(failed).toBeGreaterThan(25);
  }, 30000);
  it('rejects tampered content and malformed saved grids', () => {
    const w = createWeave();
    expect(validWeave(w)).toBe(true);
    w.puzzle.answer[0] = 'Z';
    expect(validWeave(w)).toBe(false);
    const x = createWeave();
    x.board[0] = 'SCRIPT';
    expect(validWeave(x)).toBe(false);
  });
});
