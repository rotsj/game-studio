import { it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { newRun, executePlan, validRun, descend, move, type ClassId } from '../src/rules';
it('audits80legal expeditions acrossfourclasses with actual floor traversal', () => {
  const rows = [];
  for (const c of ['vanguard', 'cinder', 'warden', 'seeker'] as ClassId[])
    for (let seed = 1; seed <= 20; seed++) {
      let r = newRun(c, seed);
      for (let n = 0; n < 1800 && r.status === 'active'; n++) r = executePlan(r);
      expect(validRun(r), `${c}:${seed}`).toBe(true);
      expect(r.status).not.toBe('active');
      rows.push({
        class: c,
        seed,
        status: r.status,
        floor: r.floor,
        turns: r.turns,
        hp: r.player.hp,
        gear: r.player.gear,
        talents: r.talents,
      });
    }
  mkdirSync('evidence', { recursive: true });
  writeFileSync('evidence/campaign-audit.json', JSON.stringify(rows, null, 2));
  expect(rows.filter((r) => r.status === 'won').length).toBeGreaterThanOrEqual(60);
  expect(rows.filter((r) => r.status === 'won').every((r) => r.turns > 300)).toBe(true);
}, 120000);
it('descent resets to entrance and cannot skip a newly reached floor', () => {
  const r = newRun('vanguard', 12);
  r.player.x = 7;
  r.player.y = 1;
  const next = descend(r);
  expect([next.player.x, next.player.y]).toEqual([1, 9]);
  expect(descend(next).floor).toBe(2);
});
it('equipment-free waiting can die despite armor and full health at start', () => {
  let r = newRun('vanguard', 12);
  const start = r.player.hp;
  for (let n = 0; n < 120 && r.status === 'active'; n++) r = move(r, 0, 0);
  expect(r.status).toBe('lost');
  expect(r.player.hp).toBeLessThan(start);
});
