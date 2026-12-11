import {
  isGraphSolvable,
  type TopologyGraph,
  type TopologyNode,
} from '@nullbound/core';

/** The cabinet's twelve positions, in the same row-major order as its renderer. */
export function createCabinetTopology(): TopologyGraph {
  const nodes = new Map<string, TopologyNode>();
  const adjacency = new Map<string, string[]>();
  for (let i = 0; i < 12; i++) {
    const column = i % 4;
    const row = Math.floor(i / 4);
    nodes.set(String(i), {
      id: String(i),
      kind: 'SLOT',
      depth: row,
      properties: { column, row },
    });
    adjacency.set(
      String(i),
      Array.from({ length: 12 }, (_, j) => j)
        .filter(
          (j) =>
            Math.abs(column - (j % 4)) + Math.abs(row - Math.floor(j / 4)) ===
            1,
        )
        .map(String),
    );
  }
  const graph: TopologyGraph = {
    nodes,
    adjacency,
    entryNodeId: '0',
    terminalNodeId: '11',
  };
  if (!isGraphSolvable(graph))
    throw new Error('Factory cabinet must be connected.');
  return graph;
}

const cabinet = createCabinetTopology();
// Payout asks the same fixed adjacency question for every drawn pair.
const adjacency = Array.from({ length: 12 }, (_, i) =>
  Array.from(
    { length: 12 },
    (_, j) => cabinet.adjacency.get(String(i))?.includes(String(j)) ?? false,
  ),
);
export const adjacent = (i: number, j: number) => adjacency[i]?.[j] ?? false;
