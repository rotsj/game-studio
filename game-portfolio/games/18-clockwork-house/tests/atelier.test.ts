import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

const inventory = JSON.parse(
  readFileSync('scripts/art/inventory.json', 'utf8'),
);
describe('offline cabinet delivery', () => {
  it('ships the fingerprinted art, recipes and bindings for every room', () => {
    for (const entry of inventory.files) {
      const bytes = readFileSync(entry.path);
      expect(bytes.byteLength, entry.path).toBe(entry.bytes);
      expect(createHash('sha256').update(bytes).digest('hex'), entry.path).toBe(
        entry.sha256,
      );
      expect(
        readFileSync('scripts/art/' + entry.source).length,
      ).toBeGreaterThan(0);
    }
    const rooms = JSON.parse(readFileSync('src/rooms.json', 'utf8'));
    expect(inventory.roomBindings.map((r: { id: number }) => r.id)).toEqual(
      rooms.map((r: { id: number }) => r.id),
    );
  });
  it('matches the removable model names and the registered pose atlas', () => {
    const glb = readFileSync('public/atelier/cabinet.glb');
    expect(glb.subarray(0, 4).toString()).toBe('glTF');
    expect(glb.readUInt32LE(4)).toBe(2);
    expect(glb.readUInt32LE(8)).toBe(glb.length);
    const doc = JSON.parse(
      glb.subarray(20, 20 + glb.readUInt32LE(12)).toString(),
    );
    const names = doc.meshes.map((m: { name: string }) => m.name);
    expect(names).toEqual(inventory.models);
    const atlas = inventory.figureAtlas;
    expect(names).toEqual(
      expect.arrayContaining([...atlas.actorOrder, ...atlas.propOrder]),
    );
    const image = inventory.files.find((a: { path: string }) =>
      a.path.endsWith('/porcelain.webp'),
    );
    expect(image.dimensions).toEqual([
      atlas.cellPixels * atlas.directions,
      atlas.cellPixels *
        (atlas.poses.length * atlas.actorOrder.length + atlas.propOrder.length),
    ]);
  });
});
