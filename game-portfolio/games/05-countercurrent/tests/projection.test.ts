import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { Matrix4, Vector4 } from 'three';
import { courses, initial, gateX, safeGateX, hazardX } from '../src/rules';
import { courseFile, px, py, LIFT, DEPTH } from '../src/projection';
import { setRaceProjection } from '../src/relief';

it('registers every gate plane, bank margin, obstacle and hull to the Canvas bake in CSS pixels', () => {
  let max = 0;
  for (const [i, course] of courses.entries()) {
    const doc = JSON.parse(readFileSync('public/' + courseFile(i) + '.gltf', 'utf8'));
    expect(doc.extras.gatePlanes).toEqual(course.gates);
    expect(doc.extras.obstacles).toEqual(course.rocks);
    expect(doc.extras.movingObstacles).toEqual(course.hazards);
    for (const z of [0, 97, course.length - 32]) {
      const r = { ...initial(i, 197), z, time: 10 };
      const camera = setRaceProjection(new Matrix4(), z / 11);
      const points = [
        [r.x, r.z],
        [1.74, z],
        [-1.64, z],
        ...course.rocks.map((k) => [k.x, k.z]),
        ...course.hazards.map((k) => [hazardX(r, k), k.z]),
      ];
      for (const [j, g] of course.gates.entries()) {
        const anchor = doc.nodes.find(
          (n: { name: string }) =>
            n.name === 'gate-' + String(j + 1).padStart(2, '0') + '-waterline',
        );
        expect(anchor.translation).toEqual([g.x, 0, g.z / 11]);
        for (const [x, half] of [
          [gateX(r, g), g.width],
          [safeGateX(r, g), g.safeWidth ?? 0],
        ]) {
          points.push([x, g.z], [x - half, g.z], [x + half, g.z]);
        }
      }
      for (const [width, height] of [
        [320, 568],
        [390, 844],
        [440, 956],
        [1280, 720],
        [1440, 900],
      ]) {
        for (const [x, worldZ] of points) {
          for (const lift of [0, 0.49]) {
            const p = new Vector4(x, lift, worldZ / 11, 1).applyMatrix4(camera);
            max = Math.max(
              max,
              Math.abs(((p.x + 1) * width) / 2 - px(x, width)),
              Math.abs(
                ((1 - p.y) * height) / 2 - py(worldZ, r, height) + ((lift * LIFT) / DEPTH) * height,
              ),
            );
          }
        }
      }
    }
  }
  expect(max).toBeLessThan(0.000001);
});
