import { it, expect, vi } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import { CairnPhysics, adaptedPlan, fresh, trials } from '../src/rules';
import { createCairnHost } from '../src/sim/host';
import { listenToContacts } from '../src/contact';
import type { VisualState } from '../src/landscape';
import type { Sound } from '../src/platform';

it('replays all 24 routes with the presentation contact observer attached', () => {
  let impacts = 0;
  const sound = {
    settings: { reducedMotion: true },
    cue: (kind: string) => {
      if (kind === 'impact') impacts++;
    },
  } as Sound;
  for (let trial = 1; trial <= trials.length; trial++) {
    const sim = new CairnPhysics(fresh(trial), 8);
    const vis = { time: 0, dust: [] } as unknown as VisualState;
    listenToContacts(sim, sound, vis);
    // Archive batches at the normal one-minute live-journal compaction boundary.
    const archive = Array.from(sim.host.getJournal()).slice(0, 0);
    const load = sim.host.load.bind(sim.host);
    vi.spyOn(sim.host, 'load').mockImplementation((checkpoint) => {
      archive.push(...sim.host.getJournal());
      return load(checkpoint);
    });
    for (const [x, a] of adaptedPlan(trial)) {
      if (sim.state.ended) break;
      sim.drop(x, a);
      for (let ticks = 0; ticks < 650 && !sim.state.ended; ticks++) {
        vis.time += 1000 / 60;
        sim.step();
      }
    }
    const log = [...archive, ...sim.host.getJournal()];
    const replay = createCairnHost(8).replay(
      8,
      log.map((entry) => entry.action),
      log,
    );
    expect(replay.valid).toBe(true);
    expect(replay.finalChecksum).toBe(computeStateChecksum(sim.host.getState()));
    expect(sim.state.medals).toContain(trial);
    expect(sim.state.ended).toBe('won');
    sim.dispose();
  }
  expect(impacts).toBeGreaterThan(24);
}, 120000);
