import { describe, expect, it } from 'vitest';
import { courses, initial, step } from '../src/rules';
import { helmInput, projectSteering } from '../src/steering';

describe('momentum-aware helm preview', () => {
  it('does not promise a gate that the foil cannot reach in time', () => {
    const gate = courses[0].gates[0];
    const race = { ...initial(), z: gate.z - 0.1, x: 1.1, velocity: 1.4, speed: 20 };
    const before = structuredClone(race);
    expect(projectSteering(race, gate.x).outcome).toBe('miss');
    expect(race).toEqual(before);
  });

  it('predicts the same gate crossing as live fixed-step steering', () => {
    const gate = courses[0].gates[0];
    let race = { ...initial(), z: gate.z - 22, x: -0.8, charge: 70 };
    const preview = projectSteering(race, gate.x, true);
    while (race.nextGate === 0 && race.status === 'race')
      race = step(race, helmInput(race, gate.x), 1 / 60, true);
    expect(preview.outcome).toBe('clear');
    expect(preview.points.at(-1)).toEqual({ x: race.x, z: race.z });
  });

  it('marks a projected impact and stops the trace at it', () => {
    const race = { ...initial(), x: 1.6, velocity: 2, charge: 80 };
    const preview = projectSteering(race, 1.65, true);
    expect(preview.outcome).toBe('hit');
    expect(preview.points.at(-1)!.x).toBeGreaterThan(1.64);
  });
});
