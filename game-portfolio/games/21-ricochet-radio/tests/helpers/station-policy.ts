import { fresh, stationFor, Table, advance, hasCircuit, type Save } from '../../src/rules';
export type Command = { dx: number; dy: number; frames: number };
export type StationTrace = {
  station: number;
  family: string;
  outcome: string;
  reason: string;
  ticks: number;
  score: number;
  mission: number;
  lives: number;
  gateKeys: number[];
  carrierHits: number[];
  ballPositions: { x: number; y: number }[];
  commands: Command[];
  save: Save;
};
function targets(t: Table) {
  const s = t.save,
    f = stationFor(s).family;
  if (f === 'gates' && s.gateKeys.length < 2)
    return t.sensors.filter(
      (b) => b.label.startsWith('gate:') && !s.gateKeys.includes(Number(b.label.slice(5))),
    );
  if (f === 'storm' && !s.stormHits) return t.sensors.filter((b) => b.label === 'storm');
  if (f === 'choice' && !s.branch)
    return t.sensors.filter((b) => b.label === 'amber' || b.label === 'teal');
  const id = stationFor(s).relay[s.mission] ?? stationFor(s).relay.at(-1)!;
  return t.relays.filter((b) => b.label === `relay:${id}`);
}
function clone(t: Table) {
  const s = structuredClone(t.save);
  s.physics = t.snapshot();
  return new Table(s);
}
function rating(s: Save, original: Save, closest: number) {
  return (
    (s.ended === 'won' ? 100000 : 0) +
    (s.mission - original.mission) * 5000 +
    (s.gateKeys.length - original.gateKeys.length) * 4000 +
    (s.carrierHits.length - original.carrierHits.length) * 3000 +
    Math.min(1, s.stormHits - original.stormHits) * 4000 +
    Number(!original.branch && !!s.branch) * 4000 +
    (s.lives - original.lives) * 20000 +
    (s.score - original.score) * 0.8 -
    closest * 2
  );
}
export function plan(t: Table): Command {
  const aims: { dx: number; dy: number }[] = [];
  const goals = targets(t);
  for (const b of t.balls.filter((b) => b.position.y > 420)) {
    for (const g of goals)
      for (let time = 16; time <= 58; time += 6) {
        const boost = hasCircuit(t.save, 'amber limiter') ? 1.15 : 1,
          dx = (((g.position.x - b.position.x) / time) * 10) / boost,
          dy = (((g.position.y - b.position.y) / time - 0.145 * time) * 12) / boost;
        for (const tweak of [-8, 0, 8])
          aims.push({
            dx: Math.max(-120, Math.min(120, dx + tweak)),
            dy: Math.max(-216, Math.min(-96, dy)),
          });
      }
  }
  for (let dx = -120; dx <= 120; dx += 30)
    for (let dy = -96; dy >= -216; dy -= 24) aims.push({ dx, dy });
  if (!aims.length) return { dx: 0, dy: -156, frames: 1 };
  let best: Command = { ...aims[0], frames: 90 },
    high = -Infinity;
  for (const a of aims) {
    const probe = clone(t);
    probe.aimLaunch(a.dx, a.dy);
    probe.plunger();
    let closest = 999,
      frames = 0;
    for (; frames < 125 && !probe.save.ended; frames++) {
      advance(probe);
      for (const b of probe.balls)
        for (const g of goals)
          closest = Math.min(
            closest,
            Math.hypot(b.position.x - g.position.x, b.position.y - g.position.y),
          );
      if (frames > 18 && probe.balls.some((b) => b.position.y > 420 && b.velocity.y > 0)) break;
    }
    const score = rating(probe.save, t.save, closest);
    if (score > high) {
      high = score;
      best = { ...a, frames: frames + 1 };
    }
  }
  return best;
}
export function runStationPolicy(station: number, career?: Save): StationTrace {
  const save = {
      ...fresh(station),
      ...(career
        ? {
            best: [...career.best],
            unlocked: career.unlocked,
            tuned: career.tuned,
            circuits: [...career.circuits],
          }
        : {}),
    },
    table = new Table(save),
    commands: Command[] = [];
  let ticks = 0;
  for (let n = 0; n < 45 && !save.ended; n++) {
    let wait = 0;
    while (!table.balls.some((b) => b.position.y > 420) && !save.ended && wait++ < 200) {
      advance(table);
      ticks++;
    }
    if (save.ended) break;
    const cmd = plan(table);
    commands.push(cmd);
    table.aimLaunch(cmd.dx, cmd.dy);
    table.plunger();
    for (let i = 0; i < cmd.frames && !save.ended; i++) {
      advance(table);
      ticks++;
    }
  }
  return {
    station,
    family: stationFor(save).family,
    outcome: save.ended ?? 'timeout',
    reason: save.ended ?? 'shot budget',
    ticks,
    score: save.score,
    mission: save.mission,
    lives: save.lives,
    gateKeys: save.gateKeys,
    carrierHits: save.carrierHits,
    ballPositions: table.balls.map((b) => ({ x: b.position.x, y: b.position.y })),
    commands,
    save: { ...structuredClone(save), physics: table.snapshot() },
  };
}
