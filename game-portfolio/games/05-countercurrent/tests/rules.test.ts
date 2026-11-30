import { describe, it, expect } from 'vitest';
import { writeFile } from 'node:fs/promises';
import {
  initial,
  step,
  courses,
  gateX,
  hazardX,
  medal,
  qualification,
  requiredRoutes,
  validRace,
} from '../src/rules';

const drive = (course: number, adaptive: boolean) => {
  let race = initial(
    course,
    0,
    courses[course].grammar === 'rapids' || course >= 15 ? 'bulwark' : 'drifter',
  );
  while (race.status === 'race' && race.time < 110) {
    const gate = courses[course].gates[race.nextGate];
    const target = adaptive && gate ? gateX(race, gate) : 0;
    race = step(race, Math.max(-1, Math.min(1, (target - race.x) * 3 - race.velocity * 0.55)));
  }
  return race;
};
const driveForkLane = (course: number, lane: 'fast' | 'safe') => {
  let race = initial(course, 0, lane === 'safe' ? 'bulwark' : 'drifter');
  while (race.status === 'race' && race.time < 110) {
    const gate = courses[course].gates[race.nextGate];
    const target = gate ? (lane === 'fast' ? gateX(race, gate) : gate.safeX!) : 0;
    race = step(race, Math.max(-1, Math.min(1, (target - race.x) * 3 - race.velocity * 0.55)));
  }
  return race;
};

describe('river course model', () => {
  it('ships eighteen courses across three terrain grammars with moving hazards', () => {
    expect(courses).toHaveLength(18);
    expect(new Set(courses.map((course) => course.grammar))).toEqual(
      new Set(['slalom', 'fork', 'rapids']),
    );
    expect(courses.every((course) => course.hazards.length > 0 && course.gates.length >= 8)).toBe(
      true,
    );
    const race = initial(4, 99);
    expect(hazardX(race, courses[4].hazards[0])).not.toBe(
      hazardX({ ...race, time: 2 }, courses[4].hazards[0]),
    );
  });

  it('requires a real course-reading policy on every heat, not passive centre steering', async () => {
    const passive = courses.map((_, course) => drive(course, false));
    const adaptive = courses.map((_, course) => drive(course, true));
    expect(adaptive.every((race) => race.status === 'win')).toBe(true);
    expect(passive.every((race) => race.status === 'loss')).toBe(true);
    expect(
      adaptive
        .filter((race) => courses[race.course].grammar === 'fork')
        .every((race) => race.routeHits >= requiredRoutes(courses[race.course])),
    ).toBe(true);
    expect(new Set(passive.map((race) => qualification(race))).size).toBeGreaterThan(2);
    const policy = courses.map((course, index) => ({
      heat: index + 1,
      name: course.name,
      grammar: course.grammar,
      requiredGates: Math.ceil(course.gates.length * (course.grammar === 'rapids' ? 0.55 : 0.7)),
      requiredRoutes: requiredRoutes(course),
      passive: {
        status: passive[index].status,
        gates: passive[index].gates,
        routes: passive[index].routeHits,
        hull: passive[index].hull,
        time: Number(passive[index].time.toFixed(2)),
        reason: passive[index].reason,
      },
      adaptive: {
        status: adaptive[index].status,
        gates: adaptive[index].gates,
        routes: adaptive[index].routeHits,
        hull: adaptive[index].hull,
        time: Number(adaptive[index].time.toFixed(2)),
        reason: adaptive[index].reason,
      },
      alternateForkPolicy:
        course.grammar === 'fork'
          ? (() => {
              const safe = driveForkLane(index, 'safe');
              return {
                status: safe.status,
                gates: safe.gates,
                routes: safe.routeHits,
                hull: safe.hull,
                time: Number(safe.time.toFixed(2)),
                reason: safe.reason,
              };
            })()
          : undefined,
    }));
    await writeFile(
      new URL('../evidence/depth-policy.json', import.meta.url),
      JSON.stringify(
        {
          note: 'Fixed-step model policy comparison. Passive holds the centre; adaptive commits to the fast fork lane and tracks gates; alternateForkPolicy tracks the wide safe lane.',
          heats: policy,
        },
        null,
        2,
      ),
    );
  });

  it('makes fork lanes a real speed-or-safety choice rather than a gate-clear counter', () => {
    const fast = driveForkLane(7, 'fast');
    const safe = driveForkLane(7, 'safe');
    expect(fast.gates).toBe(safe.gates);
    expect(fast.routeHits).toBeGreaterThan(0);
    expect(safe.routeHits).toBe(0);
    expect(fast.time).toBeLessThan(safe.time);
    expect(fast.status).toBe('win');
    expect(safe.status).toBe('loss');
    expect(safe.reason).toContain('committed fork calls');
    expect(safe.hull).toBeGreaterThanOrEqual(fast.hull);
  });

  it('keeps deterministic fixed steps and validates v3 saves', () => {
    let a = initial(3),
      b = initial(3);
    for (let i = 0; i < 300; i++) {
      a = step(a, Math.sin(i * 0.02));
      b = step(b, Math.sin(i * 0.02));
    }
    expect(a).toEqual(b);
    expect(validRace(a)).toBe(true);
    expect(validRace({ ...a, hull: -1 })).toBe(false);
    expect(validRace({ ...a, course: 18 })).toBe(false);
  });

  it('does not award a missed gate or mutate terminal state', () => {
    const race = { ...initial(), x: 1.3, z: 57.95, speed: 20 };
    const next = step(race, 0);
    expect(next.nextGate).toBe(1);
    expect(next.gates).toBe(0);
    const end = { ...next, status: 'win' as const };
    expect(step(end, 1)).toBe(end);
    expect(medal(end)).toBeGreaterThanOrEqual(0);
  });
});
