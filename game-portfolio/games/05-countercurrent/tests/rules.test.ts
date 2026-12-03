import { describe, it, expect } from 'vitest';
import { mkdir, writeFile } from 'node:fs/promises';
import {
  initial,
  step,
  courses,
  gateX,
  hazardX,
  medal,
  qualification,
  requiredGates,
  requiredRoutes,
  safeGateX,
  validRace,
} from '../src/rules';

const drive = (course: number, adaptive: boolean, surge = false) => {
  let race = initial(
    course,
    0,
    courses[course].grammar === 'rapids' || course >= 15 ? 'bulwark' : 'drifter',
  );
  while (race.status === 'race' && race.time < 110) {
    const gate = courses[course].gates[race.nextGate];
    const target = adaptive && gate ? gateX(race, gate) : 0;
    race = step(
      race,
      Math.max(-1, Math.min(1, (target - race.x) * 3 - race.velocity * 0.55)),
      1 / 60,
      surge && race.charge >= 35,
    );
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
const driveAdaptive = (course: number, seed: number, hull: 'drifter' | 'bulwark') => {
  let race = initial(course, seed, hull);
  let heldTarget = 0;
  let heldSurge = false;
  let frames = 0;
  while (race.status === 'race' && race.time < 110) {
    // Mirror the portrait touch driver: the held finger position is refreshed
    // only every 200ms, while steering continues to integrate each fixed tick.
    if (frames++ % 12 === 0) {
      const gate = courses[course].gates[race.nextGate];
      heldTarget = gate ? gateX(race, gate) : 0;
      heldSurge = race.charge >= 35;
    }
    race = step(
      race,
      Math.max(-1, Math.min(1, (heldTarget - race.x) * 3 - race.velocity * 0.55)),
      1 / 60,
      heldSurge,
    );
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
    const adaptive = courses.map((_, course) => drive(course, true, true));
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
      requiredGates: requiredGates(course),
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
    await mkdir(new URL('../evidence/', import.meta.url), { recursive: true });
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

  it('keeps every heat reachable for both campaign hulls across seeded currents on a 200ms held target', async () => {
    const seeds = [0, 42, 20261203];
    const hulls: Array<'drifter' | 'bulwark'> = ['drifter', 'bulwark'];
    const sweep = courses.flatMap((_, course) =>
      hulls.flatMap((hull) => seeds.map((seed) => driveAdaptive(course, seed, hull))),
    );
    expect(sweep).toHaveLength(108);
    expect(sweep.every((race) => race.status === 'win')).toBe(true);
    const gateMargin = Math.min(
      ...sweep.map((race) => race.gates - requiredGates(courses[race.course])),
    );
    const routeMargin = Math.min(
      ...sweep
        .filter((race) => courses[race.course].grammar === 'fork')
        .map((race) => race.routeHits - requiredRoutes(courses[race.course])),
    );
    const hullMargin = Math.min(
      ...sweep
        .filter((race) => courses[race.course].grammar === 'rapids')
        .map((race) => race.hull - 2),
    );
    const timeMargin = Math.min(...sweep.map((race) => courses[race.course].timeLimit - race.time));
    await mkdir(new URL('../evidence/', import.meta.url), { recursive: true });
    await writeFile(
      new URL('../evidence/held-target-policy.json', import.meta.url),
      JSON.stringify(
        { runs: sweep.length, gateMargin, routeMargin, hullMargin, timeMargin },
        null,
        2,
      ),
    );
  });

  it('makes fork lanes a real speed-or-safety choice rather than a gate-clear counter', () => {
    for (const seed of [0, 42, 20261203]) {
      courses.forEach((course, courseIndex) => {
        if (course.grammar !== 'fork') return;
        const race = initial(courseIndex, seed);
        for (const gate of course.gates)
          expect(Math.abs(gateX(race, gate) - safeGateX(race, gate)) - gate.width).toBeGreaterThan(
            (gate.safeWidth ?? 0) + 0.01,
          );
      });
    }
    const fast = driveForkLane(7, 'fast');
    const safe = driveForkLane(7, 'safe');
    expect(fast.gates).toBe(safe.gates);
    expect(fast.routeHits).toBeGreaterThan(0);
    expect(safe.routeHits).toBe(0);
    expect(fast.time).toBeLessThan(safe.time);
    expect(fast.status).toBe('win');
    expect(safe.status).toBe('loss');
    expect(safe.reason).toContain('fast lines short');
    expect(safe.hull).toBeGreaterThanOrEqual(fast.hull);
  });

  it('keeps deterministic fixed steps and validates v4 saves', () => {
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

  it('turns clean gates into a spendable chain and breaks it on a miss', () => {
    const gate = courses[0].gates[0];
    const clear = step({ ...initial(), z: gate.z - 0.05, x: gate.x, speed: 20 }, 0);
    expect(clear.combo).toBe(1);
    expect(clear.charge).toBeGreaterThan(0);
    expect(clear.score).toBeGreaterThan(0);
    const boosted = step({ ...clear, charge: 100, z: 20 }, 0, 1 / 30, true);
    expect(boosted.boosting).toBe(true);
    expect(boosted.charge).toBeLessThan(100);
    const missGate = courses[0].gates[1];
    const missed = step({ ...clear, z: missGate.z - 0.05, x: -1.7, speed: 20 }, 0);
    expect(missed.combo).toBe(0);
    expect(missed.event).toBe('miss');
    expect(validRace({ ...clear, version: 3 })).toBe(false);
    expect(validRace({ ...clear, charge: 101 })).toBe(false);
  });

  it('ends a heat at its countdown with a precise remaining-distance loss', () => {
    const course = courses[0];
    const timedOut = step({ ...initial(), time: course.timeLimit - 0.01, z: 180 }, 0, 1 / 30);
    expect(timedOut.status).toBe('loss');
    expect(timedOut.reason).toMatch(/^\d+m short of the finish$/);
  });

  it('charges Surge through fixed time rather than a frame-rate-dependent speed jump', () => {
    const base = { ...initial(), charge: 100, speed: 12, x: 0, velocity: 0 };
    const oneStep = step(base, 0, 1 / 60, true);
    let split = base;
    for (let i = 0; i < 5; i++) split = step(split, 0, 1 / 300, true);
    expect(oneStep.speed).toBeLessThan(13);
    expect(oneStep.speed).toBeCloseTo(split.speed, 3);
    expect(oneStep.charge).toBeCloseTo(split.charge, 3);
    expect(oneStep.speed).toBeGreaterThan(step(base, 0, 1 / 60, false).speed);
    const offSeam = { ...base, x: 1.2 };
    expect(step(offSeam, 0, 1 / 60, true).speed).toBeGreaterThan(
      step(offSeam, 0, 1 / 60, false).speed,
    );
  });

  it('awards a qualifying finish on the exact clock, but rejects a late line crossing honestly', () => {
    const course = courses[0];
    const qualified = {
      ...initial(),
      gates: course.gates.length,
      nextGate: course.gates.length,
      hull: 4,
      speed: 20,
      z: course.length - 0.9,
      time: course.timeLimit - 0.05,
    };
    const onTime = step(qualified, 0, 0.05);
    expect(onTime.status).toBe('win');
    const late = step({ ...qualified, time: course.timeLimit - 0.049 }, 0, 0.05);
    expect(late.status).toBe('loss');
    expect(late.reason).toBe('clock expired at the line');
  });
});
