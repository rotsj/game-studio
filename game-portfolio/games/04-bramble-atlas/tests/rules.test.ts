import { describe, it, expect } from 'vitest';
import {
  fresh,
  play,
  endTurn,
  reward,
  route,
  valid,
  cards,
  encounterType,
  bossPattern,
  bossIndex,
  ENCOUNTERS,
  retryEncounter,
  turnLimit,
  preview,
} from '../src/rules';
import { policy } from './policy';
describe('living deck', () => {
  it('completes twelve-encounter volumes with all three asymmetric starters', () => {
    for (const [seed, style] of [
      [83685, 0],
      [83588, 1],
      [83491, 2],
    ]) {
      let r = fresh(seed, style);
      const guardians = new Set<string>();
      for (let n = 0; n < 1500 && !['won', 'lost'].includes(r.phase); n++) {
        if (r.encounter % 3 === 2) guardians.add(bossPattern(r));
        r = policy(r);
      }
      expect(r.phase).toBe('won');
      expect(r.specimens).toBe(ENCOUNTERS);
      expect(guardians.size).toBe(4);
    }
  });
  it('each guardian changes the effect or order of card play', () => {
    const b = (kind: number) => {
      let r = {
        ...fresh(100),
        encounter: 2,
        hand: ['briar', 'fern', 'elm', 'yarrow', 'sage'],
        energy: 9,
        foe: 40,
      };
      while (bossIndex(r) !== kind) r.seed++;
      return r;
    };
    const armor = b(0);
    expect(play(armor, 'briar').foe).toBe(37);
    expect(play({ ...armor, guard: 4 }, 'briar').foe).toBe(34);
    const mirror = b(1);
    expect(play(mirror, 'briar').spirit).toBe(30);
    expect(play({ ...mirror, weak: 1 }, 'briar').spirit).toBe(32);
    expect(play(b(2), 'yarrow').poison).toBe(0);
    const heron = b(3);
    expect(play(heron, 'briar').foe).toBe(40);
    expect(play(play(heron, 'fern'), 'briar').foe).toBe(34);
  });
  it('conserves every page through card play, draw, discard and reshuffle', () => {
    let r = fresh();
    const sorted = (a: string[]) => [...a].sort();
    for (let i = 0; i < 40 && r.phase === 'battle'; i++) {
      r = i % 2 ? endTurn(r) : play(r, r.hand[0]);
      expect(sorted([...r.hand, ...r.deck, ...r.discard, ...r.resting])).toEqual(
        sorted(r.collection),
      );
    }
  });
  it('deals a valid three-family guided opening without inventing cards for every starter', () => {
    const sorted = (pages: string[]) => pages.slice().sort();
    for (const style of [0, 1, 2]) {
      const r = fresh(83491, style);
      expect(
        new Set(r.hand.slice(0, 3).map((id) => cards.find((card) => card.id === id)?.kind)).size,
      ).toBe(3);
      expect(sorted([...r.hand, ...r.deck])).toEqual(sorted(r.collection));
    }
  });
  it('rewards three distinct page families and makes repeat families reset the weave', () => {
    const opening = fresh(83491, 0);
    expect(opening.hand).toContain('fern');
    expect(opening.hand).toContain('briar');
    expect(opening.hand).toContain('elm');
    const two = play(play(opening, 'fern'), 'briar');
    expect(two.chain).toEqual(['trail', 'thorn']);
    const bloom = play(two, 'elm');
    expect(bloom.blooms).toBe(1);
    expect(bloom.lastBloom).toBe(true);
    expect(bloom.chain).toEqual([]);
    expect(preview(two, 'elm')).toMatchObject({ blooms: 1, damage: 4, guard: 12, light: 0 });
    expect(play(play(opening, 'briar'), 'briar').chain).toEqual(['thorn']);
  });
  it('closes encounters at dusk and reopens the identical checkpoint immediately', () => {
    const entry = fresh(71, 2);
    const entryHand = [...entry.hand],
      entryDeck = [...entry.deck];
    let r = {
      ...entry,
      foe: 99,
      maxFoe: 99,
      score: 41,
      blooms: 3,
      checkpointScore: 7,
      checkpointBlooms: 1,
    };
    for (let i = 0; i < turnLimit(r); i++) r = endTurn(r);
    expect(r.phase).toBe('lost');
    const first = retryEncounter(r);
    const second = retryEncounter(r);
    expect(first.phase).toBe('battle');
    expect(first.foe).toBe(99);
    expect(first.spirit).toBe(32);
    expect(first.score).toBe(7);
    expect(first.blooms).toBe(1);
    expect(first.hand).toEqual(entryHand);
    expect(first.deck).toEqual(entryDeck);
    expect(first.hand).toEqual(second.hand);
    expect(first.deck).toEqual(second.deck);
    expect([...first.hand, ...first.deck].sort()).toEqual(first.collection.slice().sort());
  });
  it('limits rewards to one offered card and prepares the next route', () => {
    const r = { ...fresh(), phase: 'reward' as const, offered: ['sage', 'elm', 'moss'] };
    const n = reward(r, 'sage');
    expect(n.collection.length).toBe(r.collection.length + 1);
    expect(reward(n, 'sage')).toBe(n);
    expect(reward(r, 'fake')).toBe(r);
    expect(route(n, 'ridge').encounter).toBe(1);
  });
  it('can fail, cannot act while failed, and validates corrupt arrays', () => {
    let r = fresh();
    while (r.phase === 'battle') r = endTurn(r);
    expect(r.phase).toBe('lost');
    expect(play(r, 'briar')).toBe(r);
    expect(valid(fresh())).toBe(true);
    expect(valid({ ...fresh(), hand: ['unknown'] })).toBe(false);
  });
  it('has thirty distinct effect combinations and deterministic shuffles', () => {
    expect(
      new Set(cards.map(({ id: _, name: __, text: ___, ...c }) => JSON.stringify(c))).size,
    ).toBeGreaterThanOrEqual(30);
    expect(fresh(99)).toEqual(fresh(99));
    expect(fresh(99).deck).not.toEqual(fresh(100).deck);
  });
  it('varies guardians and starters across replay seeds', () => {
    expect(cards).toHaveLength(30);
    expect(
      new Set(Array.from({ length: 24 }, (_, i) => encounterType(fresh(100 + i, i % 3)))).size,
    ).toBe(12);
    expect(
      new Set(
        Array.from({ length: 16 }, (_, i) => bossPattern({ ...fresh(200 + i), encounter: 2 })),
      ).size,
    ).toBe(4);
    expect(fresh(3, 0).collection).not.toEqual(fresh(3, 1).collection);
  });
});
