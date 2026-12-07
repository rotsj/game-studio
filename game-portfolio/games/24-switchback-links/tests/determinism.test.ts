import { describe, expect, it } from 'vitest';
import { DeterministicPRNG, EngineHost, computeStateChecksum } from '@nullbound/core';
import { HOLES, legalPlan } from '../src/rules';
import { dailyHoles, freshSession, validSession } from '../src/session';
import {
  createSwitchbackHost,
  switchbackDefinition,
  type SwitchbackAction,
  type SwitchbackSnapshot,
} from '../src/sim/kernel';

function assertNoNaN(snapshot: SwitchbackSnapshot) {
  const { active, save } = snapshot.entities;
  expect(Number.isFinite(snapshot.tick)).toBe(true);
  expect(Number.isFinite(save.coins)).toBe(true);
  expect(validSession(save)).toBe(true);
  if (active?.ball) {
    for (const v of [active.ball.x, active.ball.y, active.ball.vx, active.ball.vy]) {
      expect(Number.isFinite(v)).toBe(true);
    }
    expect(Number.isInteger(active.clock)).toBe(true);
    expect(active.clock).toBeGreaterThanOrEqual(0);
  }
}

describe('switchback-links @nullbound/core determinism', () => {
  it('produces byte-identical snapshots and valid journal replay for identical (seed, actions)', () => {
    const seed = 20261204;
    const plan = legalPlan(HOLES[0], ['draw', 'punch', 'bank'], false, 7);
    expect(plan.won).toBe(true);

    const actions: SwitchbackAction[] = [
      { type: 'START_RUN', payload: { mode: 'career', hole: 0, day: '2026-12-04', startedAt: 1000 } },
    ];
    for (const s of plan.shots) {
      actions.push({ type: 'SELECT_TECH', payload: { tech: s.tech } });
      actions.push({ type: 'SHOOT', payload: { angle: s.angle, power: s.power } });
      actions.push({ type: 'STEP', payload: { steps: s.frames + 1 } });
    }
    actions.push({ type: 'BANK_HOLE', payload: {} });
    actions.push({ type: 'TOGGLE_ALT', payload: {} });

    const hostA = createSwitchbackHost(seed);
    for (const action of actions) {
      hostA.dispatch(action);
    }

    const hostB = createSwitchbackHost(seed);
    for (const action of actions) {
      hostB.dispatch(action);
    }

    const snapA = hostA.getState();
    const snapB = hostB.getState();

    expect(JSON.stringify(snapA)).toBe(JSON.stringify(snapB));
    expect(computeStateChecksum(snapA)).toBe(computeStateChecksum(snapB));
    expect(snapA.entities.save.medals).toContain(0);
    expect(snapA.entities.active?.hole).toBe(1);

    const verification = hostA.replay(seed, actions, hostA.getJournal());
    expect(verification.valid).toBe(true);
    expect(verification.finalChecksum).toBe(computeStateChecksum(snapA));

    const tampered: SwitchbackAction[] = [
      ...actions.slice(0, 2),
      { type: 'SHOOT', payload: { angle: 0.1, power: 0.99 } },
      ...actions.slice(3),
    ];
    expect(hostA.replay(seed, tampered, hostA.getJournal()).valid).toBe(false);
  });

  it('supports save()/load() checkpoints and rewind() across the 64-tick boundary', () => {
    const seed = 777;
    const host = createSwitchbackHost(seed);
    host.dispatch({
      type: 'START_RUN',
      payload: { mode: 'career', hole: 0, day: '2026-12-04', startedAt: 2000 },
    });
    host.dispatch({ type: 'SHOOT', payload: { angle: 0.05, power: 0.45 } });

    // Advance 66 individual ticks to cross the 64-tick checkpoint boundary
    for (let i = 0; i < 66; i++) {
      host.dispatch({ type: 'STEP', payload: { steps: 1 } });
    }

    const atTick68 = host.getState();
    const saved = host.save();

    const restored = new EngineHost(switchbackDefinition);
    const loaded = restored.load(saved);
    expect(JSON.stringify(loaded)).toBe(JSON.stringify(atTick68));

    // Rewind 5 steps and verify deterministic continuation
    const rewound = host.rewind(5);
    expect(rewound.tick).toBe(atTick68.tick - 5);

    for (let i = 0; i < 5; i++) {
      host.dispatch({ type: 'STEP', payload: { steps: 1 } });
    }
    expect(computeStateChecksum(host.getState())).toBe(computeStateChecksum(atTick68));
  });

  it('hydrates valid legacy saves and falls back safely on corrupt saves', () => {
    const legacy = freshSession();
    legacy.coins = 25;
    legacy.holes = [0, 1, 2];
    legacy.active = {
      mode: 'career',
      hole: 2,
      daily: '2026-12-04',
      dailyIndex: 0,
      bag: [...legacy.bag],
      strokes: 1,
      startedAt: 5000,
      clock: 12,
      tech: 'punch',
      alt: false,
      dailyTotal: 0,
      ball: {
        x: 160,
        y: 220,
        vx: 0,
        vy: 0,
        strokes: 1,
        wet: false,
        holed: false,
        skips: 0,
        waterPass: false,
        last: 'punch',
        resting: true,
      },
    };

    const host = createSwitchbackHost();
    const hydrated = host.dispatch({ type: 'HYDRATE_SAVE', payload: { save: legacy } });
    expect(hydrated.snapshot.entities.save.coins).toBe(25);
    expect(hydrated.snapshot.entities.active?.hole).toBe(2);
    expect(hydrated.snapshot.entities.active?.tech).toBe('punch');

    const corrupt = { ...freshSession(), scores: [1, 2] } as unknown as ReturnType<typeof freshSession>;
    const fallback = host.dispatch({ type: 'HYDRATE_SAVE', payload: { save: corrupt } });
    expect(fallback.snapshot.entities.save.coins).toBe(0);
    expect(fallback.snapshot.entities.active).toBeNull();
  });

  it('generates 6 distinct deterministic daily holes via DeterministicPRNG', () => {
    const a = dailyHoles('2026-12-04');
    const b = dailyHoles('2026-12-04');
    const c = dailyHoles('2026-12-05');

    expect(a).toEqual(b);
    expect(a).toHaveLength(6);
    expect(new Set(a).size).toBe(6);
    expect(a.every((h) => Number.isInteger(h) && h >= 0 && h < 48)).toBe(true);
    expect(c).not.toEqual(a);
  });

  it('runs 10 seeds x 65+ progressing steps without deadlocks, NaNs, or invariant failures', () => {
    for (let s = 1; s <= 10; s++) {
      const seed = 9000 + s * 137;
      const prng = new DeterministicPRNG(seed);
      const host = createSwitchbackHost(seed);
      const mode = s % 2 === 0 ? 'daily' : 'career';

      host.dispatch({
        type: 'START_RUN',
        payload: { mode, hole: 0, day: `2026-12-${String(s).padStart(2, '0')}`, startedAt: 1000 + s },
      });

      let stepsExecuted = 0;
      let holesBanked = 0;

      while (stepsExecuted < 70) {
        const snap = host.getState();
        assertNoNaN(snap);
        const active = snap.entities.active;
        if (!active) {
          host.dispatch({
            type: 'START_RUN',
            payload: { mode: 'career', hole: 0, day: '2026-12-04', startedAt: 2000 + stepsExecuted },
          });
          stepsExecuted++;
          continue;
        }

        if (snap.entities.busted || active.ball?.wet) {
          host.dispatch({ type: 'RETRY_HOLE', payload: {} });
          stepsExecuted++;
          continue;
        }

        if (active.ball?.holed) {
          host.dispatch({ type: 'BANK_HOLE', payload: {} });
          holesBanked++;
          stepsExecuted++;
          continue;
        }

        if (!active.ball || active.ball.resting) {
          const plan = legalPlan(
            HOLES[active.hole],
            active.bag as ('draw' | 'punch' | 'bank')[],
            active.alt,
            7,
            active.ball,
            active.clock,
          );
          const nextShot = plan.shots[0] ?? {
            angle: (prng.nextFloat() - 0.5) * 0.6,
            power: 0.35 + prng.nextFloat() * 0.4,
            tech: active.bag[prng.nextInt(0, active.bag.length - 1)] as 'draw' | 'punch' | 'bank',
          };
          host.dispatch({ type: 'SELECT_TECH', payload: { tech: nextShot.tech } });
          host.dispatch({
            type: 'SHOOT',
            payload: { angle: nextShot.angle, power: nextShot.power },
          });
          stepsExecuted += 2;
        }

        // Step physics in deterministic chunks until ball rests, wets, or holes
        let guard = 0;
        while (guard < 40 && stepsExecuted < 75) {
          const current = host.getState().entities.active;
          if (!current?.ball || current.ball.holed || current.ball.wet || current.ball.resting) break;
          host.dispatch({ type: 'STEP', payload: { steps: 30 } });
          assertNoNaN(host.getState());
          stepsExecuted++;
          guard++;
        }
      }

      expect(stepsExecuted).toBeGreaterThanOrEqual(65);
      expect(holesBanked).toBeGreaterThan(0);
      assertNoNaN(host.getState());
    }
  });
});
