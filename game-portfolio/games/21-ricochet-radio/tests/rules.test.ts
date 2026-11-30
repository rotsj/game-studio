import { describe, it, expect } from 'vitest';
import {
  fresh,
  valid,
  stations,
  registerHit,
  openGate,
  registerStorm,
  chooseBand,
  tickMission,
  Table,
} from '../src/rules';
describe('broadcast archive', () => {
  it('contains 42 stations across six mechanically distinct families and four table layouts', () => {
    expect(stations).toHaveLength(42);
    expect(new Set(stations.map((s) => s.family))).toEqual(
      new Set(['relay', 'gates', 'storm', 'echo', 'choice', 'multiball']),
    );
    expect(new Set(stations.map((s) => s.layout))).toEqual(new Set([0, 1, 2, 3]));
    expect(stations.every((s) => s.relay.length >= 3 && s.target > 0)).toBe(true);
  });
  it('only credits ordered relays and unlocks a completed station', () => {
    const s = fresh(0);
    registerHit(s, 5, 999);
    expect(s.mission).toBe(0);
    for (const r of stations[0].relay) registerHit(s, r, 999);
    expect(s.ended).toBe('won');
    expect(s.unlocked).toBe(1);
    expect(s.tuned).toBe(1);
  });
  it('rejects corrupt saves and keeps physics balls inside a recoverable table', () => {
    expect(valid({ v: 1 })).toBe(false);
    const t = new Table(fresh());
    for (let i = 0; i < 120; i++) t.step();
    expect(t.balls).toHaveLength(1);
    expect(t.balls[0].position.x).toBeGreaterThan(0);
  });
  it('makes gate, storm, echo and fork strategies materially different', () => {
    const gate = fresh(7);
    registerHit(gate, stations[7].relay[0], 999);
    expect(gate.mission).toBe(0);
    openGate(gate, 0);
    openGate(gate, 0);
    expect(gate.gate).toBe(1);
    openGate(gate, 1);
    registerHit(gate, stations[7].relay[0], 999);
    expect(gate.mission).toBe(1);
    const storm = fresh(14);
    registerStorm(storm);
    registerHit(storm, stations[14].relay[0], 100);
    expect(storm.score).toBeGreaterThan(300);
    const echo = fresh(21);
    registerHit(echo, stations[21].relay[0], 100);
    expect(echo.echo).toBeGreaterThan(0);
    for (let i = 0; i < 901; i++) tickMission(echo);
    expect(echo.mission).toBe(0);
    const choice = fresh(28);
    chooseBand(choice, 'teal');
    const before = choice.score;
    registerHit(choice, stations[28].relay[0], 100);
    expect(choice.score - before).toBeGreaterThan(100);
  });
  it('builds sensors and collision geometry for every family', () => {
    for (const station of [0, 7, 14, 21, 28, 35]) {
      const table = new Table(fresh(station));
      expect(table.relays.length).toBe(stations[station].relay.length);
      if (stations[station].family === 'gates') expect(table.gates).toHaveLength(2);
      if (stations[station].family === 'multiball') expect(table.balls).toHaveLength(2);
    }
  });
  it('opens physical gate collisions, shifts the storm, and builds the frequency fork', () => {
    const gate = new Table(fresh(7));
    expect(gate.gates.every((g) => g.collisionFilter.mask !== 0)).toBe(true);
    openGate(gate.save, 0);
    openGate(gate.save, 1);
    gate.sync();
    expect(gate.gates.every((g) => g.collisionFilter.mask === 0)).toBe(true);
    const storm = new Table(fresh(14)),
      before = storm.sensors.find((s) => s.label === 'storm')!.position.x;
    for (let i = 0; i < 30; i++) storm.step();
    expect(storm.sensors.find((s) => s.label === 'storm')!.position.x).not.toBe(before);
    const fork = new Table(fresh(28));
    expect(fork.sensors.map((s) => s.label)).toEqual(expect.arrayContaining(['amber', 'teal']));
  });
  it('gives multiball two carriers and a rising relay return', () => {
    const s = fresh(35),
      table = new Table(s);
    expect(table.balls).toHaveLength(2);
    registerHit(s, stations[35].relay[0], 100);
    const first = s.score;
    registerHit(s, stations[35].relay[1], 100);
    expect(s.score - first).toBeGreaterThan(350);
  });
  it('extends echo and storm windows through earned circuits', () => {
    const echo = fresh(21);
    echo.circuits.push('echo valve');
    registerHit(echo, stations[21].relay[0], 100);
    expect(echo.echo).toBe(1200);
    const storm = fresh(14);
    storm.circuits.push('storm lens');
    registerStorm(storm);
    expect(storm.combo).toBe(240);
  });
  it('keeps forty-two table seeds finite under launches and flippers', () => {
    for (let seed = 0; seed < 42; seed++) {
      const s = fresh(seed),
        table = new Table(s);
      for (let frame = 0; frame < 180; frame++) {
        if (frame % 19 === 0) table.plunger();
        if (frame % 7 === 0) table.flip(frame % 2 === 0);
        table.step();
      }
      expect(
        table.balls.every((b) => Number.isFinite(b.position.x) && Number.isFinite(b.position.y)),
      ).toBe(true);
      expect(s.lives).toBeGreaterThanOrEqual(0);
    }
  });
  it('awards a circuit at each fourth completed broadcast', () => {
    const s = fresh(0);
    s.tuned = 3;
    for (const r of stations[0].relay) registerHit(s, r, 999);
    expect(s.circuits).toContain('vector coil');
  });
  it('requires two distinct gate keys and rejects repeat key farming', () => {
    const s = fresh(7);
    openGate(s, 0);
    const afterFirst = s.score;
    openGate(s, 0);
    expect(s.gateKeys).toEqual([0]);
    expect(s.score).toBe(afterFirst);
    openGate(s, 1);
    expect(s.gateKeys).toEqual([0, 1]);
  });
  it('does not complete multiball until both physical carrier ids have contributed', () => {
    const s = fresh(35),
      st = stations[35];
    s.mission = st.relay.length - 1;
    s.score = st.target;
    registerHit(s, st.relay.at(-1)!, 0, 0);
    expect(s.ended).toBeUndefined();
    s.mission = st.relay.length - 1;
    registerHit(s, st.relay.at(-1)!, 0, 1);
    expect(s.ended).toBe('won');
  });
  it('recovers bottom drains and keeps distinct multiball sensor events', () => {
    const s = fresh(35),
      table = new Table(s);
    table.balls[0].position.y = 600;
    table.balls[1].position.y = 600;
    table.step();
    expect(table.balls.every((ball) => ball.position.x === 300 && ball.position.y === 450)).toBe(
      true,
    );
    expect(s.lives).toBe(1);
    table.aimLaunch(-58, -152);
    table.plunger();
    const events = Array.from({ length: 60 }, () => table.step())
      .flat()
      .filter((event) => event.type === 'relay');
    expect(new Set(events.map((event) => event.carrier)).size).toBeGreaterThanOrEqual(1);
  });
  it('refuses malformed settings, missing campaign fields, and post-win farming', () => {
    expect(valid({ ...fresh(), circuits: undefined })).toBe(false);
    expect(valid({ ...fresh(), settings: { music: 'yes', sfx: true, reducedMotion: false } })).toBe(
      false,
    );
    const s = fresh();
    for (const relay of stations[0].relay) registerHit(s, relay, 999);
    const reward = [s.tuned, s.score];
    registerHit(s, stations[0].relay[0], 999);
    expect([s.tuned, s.score]).toEqual(reward);
  });
  it('keeps touch-drag launch vectors as physical Matter trajectories', () => {
    const table = new Table(fresh());
    table.aimLaunch(-58, -152);
    table.plunger();
    expect(table.balls[0].velocity.x).toBeLessThan(-5);
    expect(table.balls[0].velocity.y).toBeLessThan(-12);
    const start = { ...table.balls[0].position };
    for (let frame = 0; frame < 20; frame++) table.step();
    expect(table.balls[0].position.x).toBeLessThan(start.x);
    expect(table.balls[0].position.y).toBeLessThan(start.y);
  });
});
it('restores physical position, velocity, timing and live gates from versioned snapshots', () => {
  const save = fresh(7),
    table = new Table(save);
  openGate(save, 1);
  table.sync();
  table.aimLaunch(-25, -190);
  table.plunger();
  for (let n = 0; n < 30; n++) table.step();
  save.physics = table.snapshot();
  expect(valid(save)).toBe(true);
  const resumed = new Table(structuredClone(save));
  expect(resumed.ticks).toBe(table.ticks);
  expect(resumed.gates[1].collisionFilter.mask).toBe(0);
  expect(resumed.gates[0].collisionFilter.mask).not.toBe(0);
  for (const [i, b] of resumed.balls.entries()) {
    expect(b.position.x).toBeCloseTo(table.balls[i].position.x, 10);
    expect(b.velocity.y).toBeCloseTo(table.balls[i].velocity.y, 10);
  }
});
it('daily broadcasts do not skip campaign locks and use the stock circuit windows', () => {
  const s = fresh(21);
  s.mode = 'daily';
  s.circuits = ['echo valve'];
  registerHit(s, stations[21].relay[0], 100);
  expect(s.echo).toBe(900);
  for (const relay of stations[21].relay.slice(1)) registerHit(s, relay, 9999);
  expect(s.ended).toBe('won');
  expect(s.unlocked).toBe(0);
  expect(Object.keys(s.daily)).toHaveLength(1);
});
it('ended states freeze echo timers and never create more rewards', () => {
  const s = fresh();
  for (const relay of stations[0].relay) registerHit(s, relay, 999);
  const table = new Table(s),
    snapshot = structuredClone(s);
  for (let n = 0; n < 120; n++) table.step();
  expect(s).toEqual(snapshot);
});

it('unguarded play drains through the open center instead of resting on an invisible floor', () => {
  const table = new Table(fresh());
  table.aimLaunch(120, -100);
  table.plunger();
  for (let frame = 0; frame < 3600 && !table.save.ended; frame++) table.step();
  expect(table.save.ended).toBe('lost');
  expect(table.save.lives).toBe(0);
});
