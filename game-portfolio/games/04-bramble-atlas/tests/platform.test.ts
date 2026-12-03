import { afterEach, describe, it, expect, vi } from 'vitest';
import { readStored, writeStored, Sound } from '../src/platform';
const valid = (v: unknown): v is { version: 2; score: number } =>
  !!v &&
  typeof v === 'object' &&
  (v as { version: number }).version === 2 &&
  Number.isFinite((v as { score: number }).score);
afterEach(() => vi.unstubAllGlobals());
describe('local persistence boundary', () => {
  it('reads and writes validated save data', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => values.set(k, v),
    });
    expect(writeStored('save', { version: 2, score: 9 })).toBe(true);
    expect(readStored('save', () => ({ version: 2 as const, score: 0 }), valid).score).toBe(9);
  });
  it('migrates a prior schema before validating it', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{"version":1,"points":7}' });
    expect(
      readStored(
        'save',
        () => ({ version: 2 as const, score: 0 }),
        valid,
        (v) => {
          const old = v as { version: number; points: number };
          return old.version === 1 ? { version: 2, score: old.points } : v;
        },
      ),
    ).toEqual({ version: 2, score: 7 });
  });
  it('recovers invalid JSON and unsupported values', () => {
    for (const raw of ['{', 'null', '{"version":99}', '{"version":2,"score":"bad"}']) {
      vi.stubGlobal('localStorage', { getItem: () => raw });
      expect(readStored('save', () => ({ version: 2 as const, score: 0 }), valid).score).toBe(0);
    }
  });
  it('continues in memory when storage is denied or full', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw Error('denied');
      },
      setItem: () => {
        throw Error('quota');
      },
    });
    expect(readStored('save', () => ({ version: 2 as const, score: 0 }), valid).score).toBe(0);
    expect(writeStored('save', { version: 2, score: 9 })).toBe(false);
  });
});

describe('audio boundary', () => {
  it('makes each combo step an exact semitone above the last', () => {
    const tone = vi.spyOn(Sound.prototype, 'tone').mockImplementation(() => {});
    const sound = new Sound({ music: true, sfx: true, reducedMotion: false });
    sound.combo(0);
    sound.combo(1);
    const calls = tone.mock.calls.filter((call) => call[1] === 0.15);
    expect(calls[1][0] / calls[0][0]).toBeCloseTo(Math.pow(2, 1 / 12), 10);
    sound.dispose();
  });
});
