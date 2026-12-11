import { createHash } from 'node:crypto';
import { Table, fresh, advance } from '../../src/rules';

// Four consecutive dual-carrier stations cover all physical layouts. Use both
// flippers, restore the checkpoint mid-flight, and hash every ordered observation.
export function flightTrace(id: number) {
  let t = new Table(fresh(id));
  const trace = createHash('sha256');
  let hits = 0;
  for (let tick = 0; tick < 330; tick++) {
    if (tick === 140) {
      t.save.physics = t.snapshot();
      t = new Table(structuredClone(t.save));
    }
    if (tick % 37 === 0) {
      t.aimLaunch((tick % 113) - 75, -164);
      t.plunger();
    }
    if (tick % 19 === 5) t.flip(tick % 2 === 0);
    const events = advance(t, '2026-12-01');
    hits += events.length;
    trace.update(
      JSON.stringify([
        events,
        t.snapshot(),
        t.save.score,
        t.save.mission,
        t.save.lives,
        t.save.carrierHits,
      ]),
    );
  }
  return { sha256: trace.digest('hex'), hits };
}
