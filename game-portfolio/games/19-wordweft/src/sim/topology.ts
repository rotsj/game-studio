import {
  findShortestPath,
  isGraphSolvable,
  type TopologyGraph,
  type TopologyNode,
} from '@nullbound/core';

type GridShape = { width: number; height: number; answer: string[] };
type PuzzleShape = GridShape & { regions: { cells: number[] }[] };

const cellId = (cell: number) => `cell:${cell}`;

/** The crossing grid as a kernel topology, used to validate generated regions. */
export function puzzleTopology(grid: GridShape): TopologyGraph {
  const open = grid.answer.map((letter, cell) => letter === '#' ? -1 : cell).filter(cell => cell >= 0);
  const nodes = new Map<string, TopologyNode>(open.map(cell => [cellId(cell), {
    id: cellId(cell), kind: 'CELL', depth: Math.floor(cell / grid.width), properties: { cell },
  }]));
  const adjacency = new Map<string, readonly string[]>();
  for (const cell of open) {
    const x = cell % grid.width, y = Math.floor(cell / grid.width);
    const links = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
      .filter(([nextX, nextY]) => nextX >= 0 && nextX < grid.width && nextY >= 0 && nextY < grid.height)
      .map(([nextX, nextY]) => nextY * grid.width + nextX)
      .filter(next => grid.answer[next] !== '#')
      .map(cellId);
    adjacency.set(cellId(cell), links);
  }
  const entry = open[0] ?? -1;
  const terminal = open.at(-1) ?? -1;
  return { nodes, adjacency, entryNodeId: cellId(entry), terminalNodeId: cellId(terminal) };
}

export function regionsAreConnected(puzzle: PuzzleShape): boolean {
  const topology = puzzleTopology(puzzle);
  for (const region of puzzle.regions) {
    if (!region.cells.length) return false;
    const expected = new Set(region.cells);
    const seen = new Set<number>([region.cells[0]]);
    const pending = [region.cells[0]];
    while (pending.length) {
      const cell = pending.pop()!;
      for (const nextId of topology.adjacency.get(cellId(cell)) ?? []) {
        const next = Number(nextId.slice('cell:'.length));
        if (expected.has(next) && !seen.has(next)) { seen.add(next); pending.push(next); }
      }
    }
    if (seen.size !== expected.size) return false;
  }
  return true;
}

export function isPuzzleTopologyConnected(grid: GridShape): boolean {
  const topology = puzzleTopology(grid);
  if (!isGraphSolvable(topology)) return false;
  return [...topology.nodes.keys()].every(node =>
    findShortestPath(topology, topology.entryNodeId, node).reachable,
  );
}
