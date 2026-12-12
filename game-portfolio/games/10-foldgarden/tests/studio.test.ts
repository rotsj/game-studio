import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createGarden, GARDENS } from '../src/game';
import { glaze, marks } from '../src/terraces';

it('maps every generated fitting to a shipped model and plan stamp, retaining overlapping tile roles', () => {
  const models = readFileSync('public/studio/terraces.glb');
  const metadata = JSON.parse(models.subarray(20, 20 + models.readUInt32LE(12)).toString());
  const modules = new Set(metadata.nodes.map((node: { name: string }) => node.name));
  const svg = readFileSync('public/studio/marks.svg', 'utf8');
  expect(modules.size).toBe(42);
  for (let level = 0; level < GARDENS; level++) {
    const g = createGarden(level);
    g.directions.forEach((_, i) => {
      const material = glaze(g, i),
        features = marks(g, i);
      expect(modules.has(material)).toBe(true);
      for (const id of [material, ...features.map((f) => f.id)])
        expect(svg).toContain(`id="${id}"`);
      expect(features.some((f) => f.id === 'tree')).toBe(g.trees.includes(i));
      expect(features.some((f) => f.id === 'hinge')).toBe(g.links.some((pair) => pair.includes(i)));
      expect(features.some((f) => f.id === 'gate')).toBe(g.gates.some(([gate]) => gate === i));
      expect(features.some((f) => f.id === 'rune')).toBe(g.keys.some(([key]) => key === i));
      expect(features.some((f) => f.id === 'inlet')).toBe(g.portals.some(([start]) => start === i));
    });
  }
});
