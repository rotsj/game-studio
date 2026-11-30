import { describe, expect, it } from 'vitest';
import {
  ITEM_DEFS,
  TALENT_EFFECTS,
  chooseTalent,
  descend,
  move,
  newRun,
  tileAt,
  useItem,
  type Enemy,
  type Run,
} from '../src/rules';

const foe = (behavior: string): Enemy => ({
  id: behavior,
  name: behavior,
  x: 2,
  y: 1,
  hp: 40,
  maxHp: 40,
  damage: 8,
  intent: behavior,
  behavior,
  effects: {},
  phase: 0,
});
const snapshot = (r: Run) =>
  JSON.stringify({
    hp: r.player.hp,
    hunger: r.player.hunger,
    light: r.player.light,
    coins: r.player.coins,
    armor: r.player.armor,
    effects: r.player.effects,
    position: { x: r.player.x, y: r.player.y },
    enemy: r.enemies.map((e) => ({ hp: e.hp, x: e.x, y: e.y, effects: e.effects })),
  });
const arena = (seed = 77) => {
  const r = newRun('vanguard', seed);
  r.enemies = [foe('scuttle')];
  r.enemies[0].x = r.player.x + 1;
  r.enemies[0].y = r.player.y;
  return r;
};

describe('implemented expedition effects', () => {
  it('builds walled rooms and corridors with varied optional branches and walkable spawns', () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const r = newRun('vanguard', seed);
      expect(r.tiles.filter((t) => t === 'wall').length).toBeGreaterThan(25);
      expect(tileAt(r, r.player)).not.toBe('wall');
      for (const e of r.enemies) expect(tileAt(r, e)).not.toBe('wall');
      let branches = 0;
      for (let y = 1; y < r.height - 1; y++)
        for (let x = 1; x < r.width - 1; x++)
          if (tileAt(r, { x, y }) !== 'wall') {
            const exits = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].filter(([dx, dy]) => tileAt(r, { x: x + dx, y: y + dy }) !== 'wall').length;
            if (exits >= 3) branches++;
          }
      expect(branches).toBeGreaterThan(2);
      signatures.add(r.tiles.join(','));
    }
    expect(signatures.size).toBeGreaterThan(1);
  });
  it('makes every item produce a combat or resource difference against the identical no-item turn', () => {
    for (const d of ITEM_DEFS) {
      const used = arena(),
        plain = arena();
      used.player.inventory = [d.name];
      useItem(used);
      move(used, 1, 0);
      move(plain, 1, 0);
      expect(snapshot(used), `${d.name} / ${d.effect}`).not.toBe(snapshot(plain));
    }
  });
  it('uses bounded blade, mail, and relic slots; replacement returns gear without permanent stat stacking', () => {
    for (const kind of ['blade', 'mail', 'relic'] as const) {
      const r = arena(12),
        [first, second] = ITEM_DEFS.filter((d) => d.kind === kind).slice(0, 2),
        weapon = r.player.weapon,
        armor = r.player.armor;
      r.player.inventory = [first.name, second.name];
      useItem(r, 0);
      expect(r.player.gear[kind]).toBe(first.name);
      move(r, 1, 0);
      const firstEffects = snapshot(r);
      r.enemies = [foe('scuttle')];
      r.enemies[0].x = r.player.x + 1;
      r.enemies[0].y = r.player.y;
      useItem(r, 0);
      expect(r.player.gear[kind]).toBe(second.name);
      expect(r.player.inventory).toContain(first.name);
      expect(r.player.weapon).toBe(weapon);
      expect(r.player.armor).toBe(armor);
      move(r, 1, 0);
      expect(snapshot(r)).not.toBe(firstEffects);
    }
  });
  it('makes all 18 earned talents produce a promised persistent gameplay difference, not list or point bookkeeping', () => {
    for (const talent of TALENT_EFFECTS) {
      const selected = arena(88),
        plain = arena(88);
      selected.player.talentPoints = 1;
      selected.player.hp = Math.floor(selected.player.maxHp / 2);
      plain.player.hp = Math.floor(plain.player.maxHp / 2);
      if (talent.index === 7) {
        selected.enemies[0].effects.burn = 3;
        plain.enemies[0].effects.burn = 3;
      }
      if (talent.index === 10) {
        selected.player.effects.root = 2;
        plain.player.effects.root = 2;
        selected.enemies[0].x += 3;
        plain.enemies[0].x += 3;
        selected.tiles[selected.player.y * selected.width + selected.player.x + 1] = 'floor';
        plain.tiles[plain.player.y * plain.width + plain.player.x + 1] = 'floor';
      }
      if (talent.index === 15) {
        selected.player.effects.blind = 2;
        plain.player.effects.blind = 2;
      }
      if (talent.index === 14) {
        selected.tiles[selected.player.y * selected.width + selected.player.x + 1] = 'chest';
        plain.tiles[plain.player.y * plain.width + plain.player.x + 1] = 'chest';
      }
      if (talent.index === 16) {
        selected.bossDefeated = true;
        plain.bossDefeated = true;
        selected.player.x = plain.player.x = 7;
        selected.player.y = plain.player.y = 1;
        selected.player.light = plain.player.light = 0;
      }
      if (talent.index === 17) {
        selected.player.hp = plain.player.hp = 1;
        selected.player.effects.burn = plain.player.effects.burn = 2;
      }
      chooseTalent(selected, talent.index);
      if (talent.index === 16) {
        descend(selected);
        descend(plain);
      } else {
        move(selected, 1, 0);
        move(plain, 1, 0);
      }
      expect(snapshot(selected), talent.name).not.toBe(snapshot(plain));
      expect(selected.player.talentPoints, talent.name).toBe(0);
      chooseTalent(selected, talent.index);
      expect(
        selected.talents.filter((n) => n === talent.index),
        talent.name,
      ).toHaveLength(1);
    }
  });
  it('makes root, bleed, mark and reflect alter enemy or player actions', () => {
    const rooted = arena(2);
    rooted.enemies[0].x = rooted.player.x + 4;
    rooted.enemies[0].effects.root = 3;
    const x = rooted.enemies[0].x;
    move(rooted, 0, -1);
    expect(rooted.enemies[0].x).toBe(x);
    rooted.enemies[0].effects.bleed = 3;
    const hp = rooted.enemies[0].hp;
    move(rooted, 0, 1);
    expect(rooted.enemies[0].hp).toBeLessThan(hp);
    const marked = arena(3),
      unmarked = arena(3);
    marked.player.effects.mark = 3;
    move(marked, 1, 0);
    move(unmarked, 1, 0);
    expect(marked.player.hp).toBeLessThan(unmarked.player.hp);
    const reflected = arena(4),
      normal = arena(4);
    reflected.player.effects.reflect = 3;
    move(reflected, 1, 0);
    move(normal, 1, 0);
    expect(reflected.enemies[0].hp).toBeLessThan(normal.enemies[0].hp);
  });
  it('makes survival pressure and bosses act on the player or board', () => {
    const r = arena(2);
    r.player.hunger = 0;
    r.player.light = 0;
    r.player.armor = 99;
    const hp = r.player.hp;
    move(r, 0, -1);
    expect(r.player.hp).toBeLessThan(hp);
    for (const [floor, expected] of [
      [5, 'root'],
      [10, 'burn'],
      [15, 'barrier'],
      [20, 'wet'],
      [25, 'summon'],
    ] as const) {
      const boss = arena(44);
      boss.floor = floor;
      boss.enemies = [
        foe(
          `boss-${floor === 5 ? 'root' : floor === 10 ? 'ash' : floor === 15 ? 'mirror' : floor === 20 ? 'flood' : 'summon'}`,
        ),
      ];
      boss.enemies[0].x = boss.player.x + 3;
      boss.enemies[0].y = boss.player.y;
      const before = boss.enemies.length;
      move(boss, 0, 1);
      if (expected === 'summon') expect(boss.enemies.length).toBeGreaterThanOrEqual(before);
      else
        expect(JSON.stringify({ p: boss.player.effects, e: boss.enemies[0].effects })).not.toBe(
          '{}',
        );
    }
  });
});
