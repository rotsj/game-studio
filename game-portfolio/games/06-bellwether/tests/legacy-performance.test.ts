import { describe, expect, it } from 'vitest';
import { computeStateChecksum } from '@nullbound/core';
import { createBellwetherHost } from '../src/game';

type Edge = ['PRESS' | 'RELEASE' | 'ADVANCE', number];
// Recorded with the pre-remaster host at 16981b2. ADVANCE counts represent 50 ms steps.
const recordings: {
  level: number;
  steps: number;
  edges: Edge[];
  grades: string[];
  score: number;
  checksum: number;
}[] = [
  {
    level: 15,
    steps: 141,
    edges: [
      ['PRESS', 0],
      ['ADVANCE', 14],
      ['RELEASE', 0],
    ],
    grades: ['Hold the bell', 'In time'],
    score: 65,
    checksum: 1873370301,
  },
  {
    level: 10,
    steps: 155,
    edges: [
      ['PRESS', 1],
      ['PRESS', 2],
      ['ADVANCE', 11],
      ['PRESS', 0],
    ],
    grades: ['Add the other bell', 'Resonant', 'Resonant'],
    score: 330,
    checksum: 1760675469,
  },
];
describe('calibrated legacy performances', () => {
  it.each(recordings)(
    'replays phrase index $level with the recorded verdicts and checksum',
    (log) => {
      const host = createBellwetherHost(601);
      host.dispatch({
        type: 'START',
        payload: { level: log.level, practice: false, daily: false },
      });
      const advance = (steps: number) => {
        for (let i = 0; i < steps; i++) host.dispatch({ type: 'ADVANCE', payload: { dt: 0.05 } });
      };
      advance(log.steps);
      const grades = [];
      for (const [type, value] of log.edges) {
        if (type === 'ADVANCE') {
          advance(value);
          continue;
        }
        const result = host.dispatch({ type, payload: { pad: value, offset: 0.06 } });
        grades.push(
          (result.events.find((e) => e.type === 'JUDGEMENT')!.data as { grade: string }).grade,
        );
      }
      expect(grades).toEqual(log.grades);
      expect(host.getState().entities.score).toBe(log.score);
      expect(computeStateChecksum(host.getState())).toBe(log.checksum);
    },
  );
});
