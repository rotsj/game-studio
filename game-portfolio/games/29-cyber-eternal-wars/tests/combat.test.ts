import { computeStateChecksum } from '@nullbound/core';
import { describe, expect, it } from 'vitest';
import { armor, createBattle, targets, validAction, validSetup } from '../src/game/combat';
import { freshProgress, MAX_LEVEL, reward, upgrade, validProgress } from '../src/game/progression';
import { ability, heroIds, stageInfo } from '../src/game/roster';
import type { Action, Battle, HeroId, Setup } from '../src/game/types';

const { levels, squad } = freshProgress();
const campaign: Setup = { mode: 'campaign', squad, levels, stage: 1 };
const end: Action = { type: 'END', payload: null };
const step: Action = { type: 'STEP', payload: null };
const play = (card: number, target: number): Action => ({
  type: 'PLAY',
  payload: { card, target },
});
const transform = (payload: number): Action => ({ type: 'TRANSFORM', payload });

function attackOrEnd(b: Battle): Action {
  if (b.phase === 'enemy') return step;
  const index = b.hand.findIndex((card) => {
    const a = ability(b, card);
    return a.target === 'enemy' && a.cost <= b.energy;
  });
  return index < 0 ? end : play(index, targets(b, b.hand[index])[0]);
}

describe('Nullbound battle actions', () => {
  it('replays the journal, rewinds, and resumes the same draws and enemy decisions from a checkpoint', () => {
    const host = createBattle(campaign, 42);
    const initial = host.getState();
    const clone = structuredClone(initial);
    const actions = [transform(0), play(0, 3), end, step, step, step, step];
    const saved = actions
      .slice(0, 3)
      .map((action) => host.dispatch(action))
      .at(-1)!;
    const checkpoint = host.save();
    const restored = createBattle(campaign, 1);
    expect(restored.load(checkpoint)).toEqual(saved.snapshot);
    for (const action of actions.slice(3))
      expect(restored.dispatch(action)).toEqual(host.dispatch(action));
    expect(initial).toEqual(clone);
    const final = host.getState();
    const journal = host.getJournal();
    expect(host.replay(42, actions, journal)).toEqual({
      valid: true,
      finalChecksum: computeStateChecksum(final),
    });
    expect(host.replay(42, [transform(1), ...actions.slice(1)], journal).valid).toBe(false);
    expect(host.rewind(4)).toEqual(saved.snapshot);
    for (const action of actions.slice(3)) host.dispatch(action);
    expect(host.getState()).toEqual(final);
  });

  it('deals the 12 different cards once in three rounds, carries energy and caps at 10', () => {
    const host = createBattle(campaign, 3);
    const draws = new Set<string>();
    for (const energy of [4, 7, 10]) {
      const b = host.getState().entities;
      expect(b.energy).toBe(energy);
      expect(b.hand).toHaveLength(4);
      for (const c of b.hand) draws.add(c.owner + '/' + c.slot);
      host.dispatch(end);
      while (host.getState().entities.phase === 'enemy') host.dispatch(step);
    }
    expect(draws.size).toBe(12);
    expect(host.getState().entities.energy).toBe(10);
  });

  it('rejects invalid targets, repeated shifts, dead actions and out-of-turn plays without changing the state', () => {
    const host = createBattle(campaign, 113);
    const b = host.dispatch(transform(0)).snapshot.entities;
    for (const action of [transform(0), transform(3), play(0, 0), play(-1, 4), play(2, 3), step]) {
      expect(validAction(b, action)).toBe(false);
      expect(() => host.dispatch(action)).toThrow('Illegal battle action');
      expect(host.getState().entities).toEqual(b);
    }
    expect(validAction(host.dispatch(end).snapshot.entities, play(0, 3))).toBe(false);
    for (let i = 0; i < 100 && host.getState().entities.phase !== 'lost'; i++)
      host.dispatch(host.getState().entities.phase === 'player' ? end : step);
    expect(host.getState().entities.phase).toBe('lost');
    expect(validAction(host.getState().entities, end)).toBe(false);
  });

  it('changes the held signature in place, stuns two enemies with Ram and skips their actions', () => {
    const host = createBattle(campaign, 26);
    const before = host.getState().entities;
    const b = host.dispatch(transform(0)).snapshot.entities;
    expect(ability(before, b.hand[0]).name).toBe('Ion Blade Cleave');
    expect(ability(b, b.hand[0]).name).toBe('Armored Ram');
    expect(armor(b.units[0])).toBeGreaterThan(armor(before.units[0]));
    const hit = host.dispatch(play(0, 3)).snapshot.entities;
    expect(hit.energy).toBe(2);
    expect(hit.units[3].intent?.kind).toBe('stun');
    expect(hit.units[4].stun).toBe(1);
    host.dispatch(end);
    for (const id of [3, 4]) {
      const turn = host.dispatch(step).snapshot.entities;
      expect(turn.last).toMatchObject({ kind: 'skip', actor: id });
      expect(turn.units[id].stun).toBe(0);
    }
  });

  it('applies the recon discount once and allows an APC to recharge the team', () => {
    const host = createBattle(campaign, 19);
    const jet = host.dispatch(transform(1)).snapshot.entities;
    expect(ability(jet, jet.hand[1]).cost).toBe(1);
    const strafe = host.dispatch(play(1, 5)).snapshot.entities;
    expect(strafe.last?.targets).toEqual([5, 3, 4]);
    expect(ability(strafe, jet.hand[1]).cost).toBe(2);
    host.dispatch(transform(2));
    expect(host.dispatch(play(1, 2)).snapshot.entities.energy).toBe(5);
  });

  it('lets a level-two Dynamo absorb an announced strike and boost the next attack', () => {
    const host = createBattle({ ...campaign, stage: 2, levels: { ...levels, volt: 2 } }, 45);
    const before = host.getState().entities;
    expect(before.units[3].intent).toMatchObject({ kind: 'strike', target: 0 });
    const guarded = host.dispatch(play(3, 0)).snapshot.entities;
    const slash = before.hand[0];
    expect(ability(guarded, slash).power).toBe(Math.round(1.3 * ability(before, slash).power));
    host.dispatch(end);
    const after = host.dispatch(step).snapshot.entities;
    expect(after.units[0].hp).toBe(before.units[0].hp);
    expect(after.units[0].shield).toBeLessThan(guarded.units[0].shield);
    expect(after.last?.impacts[0].text).toBe('BLOCK');
  });

  it('applies shield, burn and armor break in the rules and emits presentation cues', () => {
    const host = createBattle({ ...campaign, squad: ['rex', 'scrapjaw', 'aegis'] }, 8);
    const broken = host.dispatch(play(0, 3)).snapshot.entities;
    expect(broken.units[3].broken).toBe(2);
    const burned = host.dispatch(play(0, 4)).snapshot.entities;
    expect(burned.units[4].burn).toBe(3);
    expect(burned.last?.impacts.some((i) => i.text === 'PLASMA BURN')).toBe(true);
    host.dispatch(end);
    while (host.getState().entities.phase === 'enemy') host.dispatch(step);
    expect(host.getState().entities.units[4].hp).toBe(burned.units[4].hp - 35);
    const ally = createBattle(campaign, 8).dispatch(play(0, 3)).snapshot.entities;
    expect(ally.units.slice(0, 3).map((u) => u.shield)).toEqual([55, 55, 55]);
  });
});

describe('Campaign, skirmishes, progression and survival', () => {
  it('exposes fifteen distinct encounters and three interruptible boss mechanics', () => {
    const stages = Array.from({ length: 15 }, (_, i) => stageInfo(i + 1));
    expect(new Set(stages.map((s) => s.name)).size).toBe(15);
    expect(new Set(stages.map((s) => s.sector)).size).toBe(3);
    expect(stages.filter((s) => s.boss)).toHaveLength(3);
    for (const [stage, turn, kind] of [
      [5, 1, 'shield'],
      [10, 2, 'burn'],
      [15, 3, 'charge'],
    ] as const) {
      const host = createBattle({ ...campaign, stage }, 5);
      expect(host.getState().entities.units[3].boss).toBe(true);
      for (let t = 1; t < turn; t++) {
        host.dispatch(end);
        while (host.getState().entities.phase === 'enemy') host.dispatch(step);
      }
      expect(host.dispatch(end).snapshot.entities.last?.kind).toBe(kind);
    }
  });

  it('earns upgrades with a real campaign victory, unlocks cards, and bounds levels', () => {
    const host = createBattle(campaign, 7);
    for (let i = 0; i < 100 && host.getState().entities.phase !== 'won'; i++)
      host.dispatch(attackOrEnd(host.getState().entities));
    const victory = host.getState().entities;
    expect(victory.phase).toBe('won');
    const fresh = freshProgress();
    const won = reward(fresh, victory, host.getState().seed);
    expect(won.cleared).toBe(1);
    expect(upgrade(fresh, 'aegis')).toBe(fresh);
    const next = upgrade(won, 'aegis');
    expect(next.levels.aegis).toBe(2);
    expect(next.shards).toBeLessThan(won.shards);
    expect(next.cores).toBeLessThan(won.cores);
    const promoted = createBattle({ ...campaign, levels: next.levels }, 7).getState().entities;
    expect(promoted.units[0].hp).toBeGreaterThan(victory.units[0].maxHp);
    expect(ability(promoted, { owner: 0, slot: 2 }).name).toBe('Fortress');
    const max = { ...next, levels: { ...levels, aegis: MAX_LEVEL }, shards: 500, cores: 200 };
    expect(upgrade(max, 'aegis')).toBe(max);
    expect(validProgress(max)).toBe(true);
    expect(validProgress({ ...max, levels: { ...levels, volt: 0 } })).toBe(false);
  });

  it('scales skirmish difficulty with a custom enemy squad', () => {
    const enemies: HeroId[] = ['volt', 'bastion', 'rex'];
    const setup: Setup = {
      mode: 'skirmish',
      squad: heroIds.slice(3, 6),
      enemies,
      difficulty: 'standard',
      levels,
    };
    expect(validSetup({ ...setup, enemies: ['aegis', 'volt', 'aegis'] })).toBe(false);
    const hp = (['standard', 'veteran', 'prime'] as const).map((difficulty) => {
      const b = createBattle({ ...setup, difficulty }, 44).getState().entities;
      expect(b.units.slice(3).map((u) => u.id)).toEqual(enemies);
      return b.units[3].hp;
    });
    expect(hp[0]).toBeLessThan(hp[1]);
    expect(hp[1]).toBeLessThan(hp[2]);
  });

  it('carries a surviving squad into another wave, records personal bests and applies relic choices', () => {
    const host = createBattle({ mode: 'gauntlet', levels, squad }, 13);
    for (let i = 0; i < 100 && host.getState().entities.phase !== 'relic'; i++)
      host.dispatch(attackOrEnd(host.getState().entities));
    const b = host.getState().entities;
    expect(b.phase).toBe('relic');
    expect(reward(freshProgress(), b, host.getState().seed)).toMatchObject({
      bestWave: 1,
      bestScore: b.score,
    });
    const next = host.dispatch({ type: 'RELIC', payload: 'reactor' }).snapshot.entities;
    expect(next).toMatchObject({
      phase: 'player',
      wave: 2,
      energy: 5,
      turn: 1,
      relics: ['reactor'],
      score: b.score,
    });
    expect(next.units[0].hp).toBe(b.units[0].hp);
    host.rewind(1);
    const repaired = host.dispatch({ type: 'RELIC', payload: 'repair' }).snapshot.entities;
    expect(repaired.units.slice(0, 3).every((u) => u.hp > 0 && u.hp <= u.maxHp)).toBe(true);
  });
});
