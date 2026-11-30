import { describe, expect, it } from 'vitest';
import {
  BIOMES,
  ITEMS,
  ITEM_DEFS,
  TALENT_EFFECTS,
  chooseTalent,
  contentFingerprint,
  descend,
  move,
  newRun,
  executePlan,
  tileAt,
  useItem,
  type ClassId,
} from '../src/rules';

const step = executePlan;
describe('Ashen expedition rules', () => {
  it('ships five realms, forty-eight unique field finds and eighteen chosen talents', () => {
    expect(BIOMES).toHaveLength(5);
    expect(ITEMS).toHaveLength(48);
    expect(new Set(ITEMS).size).toBe(48);
    expect(TALENT_EFFECTS).toHaveLength(18);
    expect(new Set(ITEM_DEFS.map((x) => x.effect + ':' + x.side + ':' + x.value))).toHaveLength(48);
  });
  it('makes generated stairs reachable and includes route-changing room features', () => {
    for (let seed = 1; seed <= 80; seed++) {
      const r = newRun('seeker', seed);
      expect(r.tiles.filter((x) => x === 'stairs')).toHaveLength(1);
      expect(r.enemies).toHaveLength(3);
      expect(r.tiles.some((x) => ['trap', 'chest', 'shrine', 'secret'].includes(x))).toBe(true);
    }
  });
  it('connects the entrance to stairs through actual walkable tiles', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const r = newRun('vanguard', seed),
        seen = new Set<string>(),
        q = [{ x: r.player.x, y: r.player.y }];
      for (let i = 0; i < q.length; i++) {
        const p = q[i],
          k = `${p.x},${p.y}`;
        if (seen.has(k)) continue;
        seen.add(k);
        for (const [x, y] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ])
          if (tileAt(r, { x: p.x + x, y: p.y + y }) !== 'wall') q.push({ x: p.x + x, y: p.y + y });
      }
      expect(seen.has('7,1')).toBe(true);
    }
  });
  it('has changing fingerprints rather than relabelled floors', () => {
    const prints = new Set(Array.from({ length: 30 }, (_, i) => contentFingerprint(i + 8)));
    expect(prints.size).toBeGreaterThan(24);
    expect(
      contentFingerprint(42)
        .split('|')
        .some((x) => x.includes('firebolt')),
    ).toBe(true);
  });
  it('makes attacks, traps, hunger and guarded boss stairs consequential', () => {
    const r = newRun('vanguard', 17);
    const hp = r.player.hp;
    const trap = r.tiles.findIndex((t) => t === 'trap');
    r.player.x = trap % r.width;
    r.player.y = Math.floor(trap / r.width);
    move(r, 0, 0);
    expect(r.player.hp).toBeLessThan(hp);
    const boss = newRun('cinder', 23);
    boss.floor = 5;
    boss.bossDefeated = false;
    boss.player.x = 7;
    boss.player.y = 1;
    expect(descend(boss).floor).toBe(5);
  });
  it('earns talent points, persists discoveries and restricts permanent equipment slots', () => {
    const r = newRun('seeker', 8);
    const armour = r.player.armor;
    expect(chooseTalent(r, 2).talents).toHaveLength(0);
    r.player.talentPoints = 1;
    chooseTalent(r, 2);
    expect(r.player.armor).toBeGreaterThan(armour);
    const mail = ITEM_DEFS.find((x) => x.kind === 'mail')!;
    r.player.inventory = [mail.name];
    useItem(r);
    expect(r.identified).toContain(mail.name);
    expect(r.player.armor).toBeGreaterThan(armour + 1);
    const next = descend(
      Object.assign(r, { bossDefeated: true, player: { ...r.player, x: 7, y: 1 } }),
    );
    expect(next.talents).toContain(2);
    expect(next.identified).toContain(mail.name);
  });
  it('planned play reaches a genuine 25-floor win for all four classes', () => {
    for (const classId of ['vanguard', 'cinder', 'warden', 'seeker'] as ClassId[]) {
      let r = newRun(classId, 101);
      for (let i = 0; i < 9000 && r.status === 'active'; i++) r = step(r);
      expect(
        `${classId} floor=${r.floor} status=${r.status} hp=${r.player.hp} hunger=${r.player.hunger} light=${r.player.light} log=${r.log[0]}`,
      ).toMatch(new RegExp(`^${classId} floor=25 status=won`));
    }
  });
  it('two identical fresh starts separate a reckless legal movement policy from route-aware survival', () => {
    let naive = newRun('cinder', 101),
      planned = newRun('cinder', 101);
    const reckless = [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ] as const;
    for (let i = 0; i < 9000 && naive.status === 'active'; i++) {
      const d = reckless[i % reckless.length];
      naive = move(naive, d[0], d[1]);
    }
    for (let i = 0; i < 9000 && planned.status === 'active'; i++) planned = step(planned);
    expect(naive.status).toBe('lost');
    expect(planned.status).toBe('won');
  });
});
