import { computeStateChecksum } from '@nullbound/core';
import { describe, expect, it } from 'vitest';
import { armor, createBattle, targets, validSetup } from '../src/game/combat';
import { gear, gearIds, validLoadouts } from '../src/game/gear';
import { freshProgress } from '../src/game/progression';
import { ability, equippedCard, heroIds, isJet, stanceDescription } from '../src/game/roster';
import type { Action, HeroId, Loadouts, Setup } from '../src/game/types';

const { levels, squad } = freshProgress();
const campaign: Setup = { mode: 'campaign', stage: 1, levels, squad };

describe('deployed gear', () => {
  it('accepts shared inventory and rejects unknown heroes, mismatched slots and malformed loads', () => {
    expect(validLoadouts({})).toBe(true);
    const shared = { weapon: 'flare', ability: 'ward' };
    expect(validLoadouts({ aegis: shared, volt: shared })).toBe(true);
    for (const loadouts of [
      [],
      null,
      false,
      { aegis: [] },
      { aegis: null },
      { unknown: shared },
      { volt: { weapon: 'ward' } },
      { rex: { ability: 'comet' } },
      { vesper: { weapon: 'constructor' } },
      { quarry: { other: 'ward' } },
    ]) {
      expect(validLoadouts(loadouts)).toBe(false);
      expect(validSetup({ ...campaign, loadouts })).toBe(false);
    }
  });

  it('keeps the original gauntlet enemy rolls and checksums for empty equipment', () => {
    for (const loadouts of [undefined, {}, { aegis: {} }]) {
      const host = createBattle({ mode: 'gauntlet', squad, levels, loadouts }, 13);
      // Captured from the six-hero release before introducing new cards.
      expect(computeStateChecksum(host.getState())).toBe(2521138015);
      host.dispatch({ type: 'END', payload: null });
      while (host.getState().entities.phase === 'enemy')
        host.dispatch({ type: 'STEP', payload: null });
      expect(computeStateChecksum(host.getState())).toBe(432159662);
    }
  });

  it('previews all 16 cards accurately and plays each through the kernel without replacing signatures or ultimates', () => {
    expect(gearIds.filter((id) => gear[id].slot === 'weapon')).toHaveLength(8);
    expect(gearIds.filter((id) => gear[id].slot === 'ability')).toHaveLength(8);
    expect(new Set(gearIds.map((id) => gear[id].name)).size).toBe(16);
    for (const id of gearIds) {
      const slot = gear[id].slot;
      const loadouts: Loadouts = { aegis: { [slot]: id } };
      // Stage two, seed 45 deals Aegis slot 0 and Volt slot 2.
      loadouts.volt = loadouts.aegis;
      const setup = { ...campaign, stage: 2, loadouts };
      const host = createBattle(setup, 45);
      const b = host.getState().entities;
      const card = slot === 'weapon' ? 0 : 3;
      const actual = ability(b, b.hand[card]);
      const owner = b.hand[card].owner;
      expect(actual).toEqual(equippedCard(b.units[owner].id, 1, slot, id));
      expect(actual.name).toBe(gear[id].name);
      expect(actual.description).toBe(gear[id].description);
      expect(actual.description).toContain(String(actual.power));
      expect(ability(b, { owner, slot: 1 }).name).toBe(
        owner === 0 ? 'Ion Blade Cleave' : 'Arc Dash',
      );
      expect(ability(b, { owner, slot: 3 }).ultimate).toBe(true);
      const target = targets(b, b.hand[card])[0];
      const next = host.dispatch({ type: 'PLAY', payload: { card, target } }).snapshot.entities;
      expect(next.last?.kind).toBe(actual.kind);
      expect(next.last?.targets).toHaveLength(actual.hits);
      expect(next.last?.impacts.length).toBeGreaterThan(0);
      expect(next.energy).toBe(4 - actual.cost + (actual.kind === 'charge' ? actual.power : 0));
    }
  });

  it('isolates deployed gear from inventory changes and mirrored opponents through replay and save/load', () => {
    const loadouts: Loadouts = { aegis: { weapon: 'flare' }, volt: { ability: 'reflex' } };
    const setup: Setup = {
      mode: 'skirmish',
      difficulty: 'standard',
      levels,
      squad,
      enemies: squad,
      loadouts,
    };
    const host = createBattle(setup, 45);
    const original = host.getState().entities;
    loadouts.aegis!.weapon = 'frost';
    expect(original.units[0].loadout?.weapon).toBe('flare');
    expect(original.units.slice(3).every((u) => !u.loadout)).toBe(true);
    const actions: Action[] = [
      { type: 'PLAY', payload: { card: 0, target: 3 } },
      { type: 'PLAY', payload: { card: 2, target: 4 } },
    ];
    const hit = host.dispatch(actions[0]).snapshot.entities;
    expect(hit.units[3].burn).toBe(3);
    const saved = host.save();
    const final = host.dispatch(actions[1]);
    expect(final.snapshot.entities.units[4].stun).toBe(1);
    expect(host.replay(45, actions, host.getJournal()).valid).toBe(true);
    const restored = createBattle(setup, 1);
    restored.load(saved);
    expect(restored.dispatch(actions[1])).toEqual(final);
  });
});

describe('expanded roster', () => {
  const recruits: HeroId[] = ['aurora', 'quarry', 'vesper'];
  it('supports all nine heroes as skirmish opponents', () => {
    expect(heroIds).toHaveLength(9);
    for (let i = 0; i < heroIds.length; i += 3) {
      const enemies = heroIds.slice(i, i + 3);
      const host = createBattle(
        { mode: 'skirmish', difficulty: 'standard', levels, squad, enemies },
        3,
      );
      expect(
        host
          .getState()
          .entities.units.slice(3)
          .map((u) => u.id),
      ).toEqual(enemies);
    }
  });

  it('switches signatures with glider, crawler and roadster bonuses while keeping upgraded cards', () => {
    const host = createBattle(
      { ...campaign, squad: recruits, levels: { ...levels, aurora: 4, quarry: 4, vesper: 4 } },
      7,
    );
    const bots = host.getState().entities;
    const signatures = bots.hand.slice(0, 3).map((c) => ability(bots, c));
    expect(signatures.map((a) => a.name)).toEqual(['Rose Circuit', 'Fault Line', 'Twilight Feint']);
    for (let i = 0; i < 3; i++) host.dispatch({ type: 'TRANSFORM', payload: i });
    const vehicles = host.getState().entities;
    expect(isJet(vehicles.units[0])).toBe(true);
    expect(armor(vehicles.units[1])).toBeGreaterThan(armor(bots.units[1]));
    expect(stanceDescription(vehicles.units[2])).toContain('1 less');
    const changed = vehicles.hand.slice(0, 3).map((c) => ability(vehicles, c));
    expect(changed.map((a) => a.name)).toEqual(['Sunrise Wake', 'Bedrock Roll', 'Slipstream']);
    expect(changed[2].cost).toBe(1);
    expect(recruits.map((_, owner) => ability(vehicles, { owner, slot: 3 }).name)).toEqual([
      'Golden Hour',
      'Mantle Split',
      'Night Rally',
    ]);
    const heal = host.dispatch({ type: 'PLAY', payload: { card: 0, target: 2 } }).snapshot.entities;
    expect(heal.units.slice(0, 3).every((u) => u.overcharge === 2)).toBe(true);
  });
});
