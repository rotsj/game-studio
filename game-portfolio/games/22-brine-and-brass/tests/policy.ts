import {
  COMMISSIONS,
  fishX,
  hazardX,
  current,
  cargo,
  progress,
  release,
  start,
  step,
  steer,
  fallback,
  settle,
  type Expedition,
  type Save,
} from '../src/rules';
export function decision(r: Expedition, goal: 'warrant' | 'catalogue' = 'warrant') {
  const c = COMMISSIONS[r.commission],
    needed = goal === 'catalogue' || progress(r) < c.goal;
  const drop =
    r.phase === 'descent' &&
    r.catches.length > 0 &&
    ((c.kind === 'release' && r.released < c.goal) ||
      // A catalogue survey keeps space for a three-slot crown after the warrant is done.
      (cargo(r) >= r.gear.capacity - (goal === 'catalogue' ? 3 : 2) && c.kind === 'tag' && needed));
  const f = r.fish.find(
    (f) =>
      !f.taken &&
      f.depth > r.depth &&
      f.depth - r.depth < (r.region === 4 ? 15 : 35) * r.gear.vision,
  );
  let target = f && cargo(r) < r.gear.capacity ? fishX(r, f) - current(r) : 0.5;
  const hx = hazardX(r);
  if (
    r.phase === 'descent' &&
    r.depth % 8 > 5 &&
    (Math.abs(target - hx) < 0.15 || Math.abs(r.line - hx) < 0.14)
  )
    target = Math.max(0.08, Math.min(0.92, hx + (r.line < hx ? -0.2 : 0.2)));
  return { drop, target, hold: r.phase === 'ascent' && r.tension < 65 };
}
export function voyage(
  seed: number, region: number, commission = region * 8, gear: number[] = [],
  goal: 'warrant' | 'catalogue' = 'warrant',
) {
  const r = start(seed, region, gear, commission);
  let actions = 0;
  while (actions++ < 2200 && !['landed', 'lost'].includes(r.phase)) {
    const d = decision(r, goal);
    if (d.drop) release(r);
    steer(r, d.target);
    step(r, d.hold);
  }
  return { r, actions };
}
export function career(targetRegion = 6): Save {
  const s = fallback();
  for (let region = 0; region < targetRegion; region++) {
    for (const n of [0, 1]) {
      let won = false;
      for (let seed = 1; seed < 25 && !won; seed++) {
        const result = voyage(seed, region, region * 8 + n);
        if (
          result.r.phase === 'landed' &&
          progress(result.r) >= COMMISSIONS[result.r.commission].goal
        ) {
          s.run = result.r;
          settle(s);
          won = true;
        }
      }
      if (!won) throw Error(`Unreachable region ${region} warrant ${n}`);
    }
    if (region < 5 && s.unlocked !== region + 1) throw Error('Permit did not unlock');
  }
  s.run = null;
  s.seen = true;
  return s;
}
