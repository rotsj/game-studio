import Matter from 'matter-js';
import type { CairnPhysics, Shape } from './rules';
import type { Sound } from './platform';
import type { VisualState } from './landscape';

const materials: Shape[] = ['slab', 'pillar', 'wedge', 'keystone'];
function directions(pair: Matter.Pair) {
  const {
    bodyA: a,
    bodyB: b,
    collision: { normal: n },
  } = pair;
  const vx = a.velocity.x - b.velocity.x,
    vy = a.velocity.y - b.velocity.y;
  return { normal: vx * n.x + vy * n.y, tangent: Math.abs(vx * n.y - vy * n.x) };
}

/** Read the normal momentum transferred across the solver. Never mutate a pair or either body. */
export function listenToContacts(sim: CairnPhysics, sound: Sound, vis: VisualState) {
  let lastImpact = -1000,
    lastFriction = -1000;
  let starting: { pair: Matter.Pair; before: number }[] = [];
  Matter.Events.on(sim.engine, 'collisionStart', (e) => {
    starting = e.pairs.map((pair) => ({ pair, before: directions(pair).normal }));
  });
  Matter.Events.on(sim.engine, 'afterUpdate', () => {
    for (const { pair, before } of starting) {
      const a = pair.bodyA,
        b = pair.bodyB;
      const mass = a.isStatic
        ? b.mass
        : b.isStatic
          ? a.mass
          : (a.mass * b.mass) / (a.mass + b.mass);
      const impulse = Math.abs(before - directions(pair).normal) * mass;
      if (impulse <= 0.25 || vis.time - lastImpact <= 65) continue;
      const band = impulse < 3 ? 0 : impulse < 8 ? 1 : 2;
      const shape: Shape = (a.isStatic ? b : a).plugin.dims.shape;
      const slate = shape === 'pillar' || shape === 'keystone';
      sound.cue('impact', 1, band * 2 + Number(slate), 0.48 + band * 0.09);
      const point = pair.collision.supports[0];
      if (
        !sound.settings.reducedMotion &&
        point &&
        vis.dust.length < (sim.stones.length > 6 ? 2 : 6)
      ) {
        vis.dust.push({ x: point.x, y: point.y, born: vis.time, row: band });
      }
      vis.caption = 'Stone contact';
      vis.captionUntil = vis.time + 460;
      lastImpact = vis.time;
    }
    starting = [];
  });
  Matter.Events.on(sim.engine, 'collisionActive', (e) => {
    if (vis.time - lastFriction <= 320) return;
    for (const pair of e.pairs) {
      const tangent = directions(pair).tangent;
      if (tangent <= 0.26) continue;
      const body = pair.bodyA.isStatic ? pair.bodyB : pair.bodyA;
      if (tangent > 1.1) sound.cue('slide', 3, 0, 0.33);
      else sound.cue('scrape', 1, Math.max(0, materials.indexOf(body.plugin.dims.shape)), 0.33);
      vis.caption = tangent > 1.1 ? 'Sliding' : 'Stone scrape';
      vis.captionUntil = vis.time + 400;
      lastFriction = vis.time;
      break;
    }
  });
}
