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

describe('tactile waterworks audio', () => {
  it('raises the glass cue by one semitone for every combo step', () => {
    const oscillators: {
      frequency: { value: number };
      type: OscillatorType;
      connect: () => void;
      start: () => void;
      stop: () => void;
      disconnect: () => void;
      onended: (() => void) | null;
    }[] = [];
    class Context {
      state: AudioContextState = 'running';
      currentTime = 0;
      destination = {} as AudioDestinationNode;
      resume = async () => undefined;
      suspend = async () => undefined;
      close = async () => undefined;
      createOscillator() {
        const oscillator = {
          frequency: { value: 0 },
          type: 'sine' as OscillatorType,
          connect: () => undefined,
          start: () => undefined,
          stop: () => undefined,
          disconnect: () => undefined,
          onended: null,
        };
        oscillators.push(oscillator);
        return oscillator as unknown as OscillatorNode;
      }
      createGain() {
        return {
          gain: { setValueAtTime: () => undefined, exponentialRampToValueAtTime: () => undefined },
          connect: () => undefined,
          disconnect: () => undefined,
        } as unknown as GainNode;
      }
    }
    vi.stubGlobal('AudioContext', Context);
    const sound = new Sound({ music: true, sfx: true, reducedMotion: false });
    sound.unlock();
    sound.turn(0, 1);
    sound.turn(1, 3);
    expect(oscillators).toHaveLength(4);
    expect(oscillators[0].type).toBe('sine');
    expect(oscillators[1].type).toBe('triangle');
    expect(oscillators[2].frequency.value / oscillators[0].frequency.value).toBeCloseTo(
      2 ** (1 / 12),
      8,
    );
  });
});
