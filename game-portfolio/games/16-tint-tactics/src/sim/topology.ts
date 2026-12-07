import { type TopologyGraph, type TopologyNode } from '@nullbound/core';

const grids = new Map<string, TopologyGraph>();

// Geometry only: occupancy, glass, anchors and lane locks belong to the rules.
// A cell path alone cannot establish that a sliding/merging puzzle is solvable.
export function boardTopology(w: number, h: number): TopologyGraph {
  const key = `${w}x${h}`;
  const cached = grids.get(key);
  if (cached) return cached;
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w), id = String(i);
    nodes.set(id, { id, kind: 'CELL', depth: x + y, properties: { x, y } });
    adjacency.set(id, [i - w, i + w, i - 1, i + 1].filter(j =>
      j >= 0 && j < w * h &&
      Math.abs(j % w - x) + Math.abs(Math.floor(j / w) - y) === 1,
    ).map(String));
  }
  const graph: TopologyGraph = {
    nodes, adjacency, entryNodeId: '0', terminalNodeId: String(w * h - 1),
  };
  grids.set(key, graph);
  return graph;
}
