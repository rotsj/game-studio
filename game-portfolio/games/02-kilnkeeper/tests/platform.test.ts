import { afterEach, describe, it, expect, vi } from 'vitest';
import { comboFrequency, readStored, Sound, writeStored } from '../src/platform';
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

describe('ceramic audio cues', () => {
  it('raises exact semitones across a firing chain', () => {
    expect(comboFrequency(220, 1)).toBe(220);
    expect(comboFrequency(220, 13)).toBeCloseTo(440, 8);
    expect(comboFrequency(220, 2) / comboFrequency(220, 1)).toBeCloseTo(2 ** (1 / 12), 8);
  });

  it('unlocks only after interaction and respects an SFX mute', () => {
    const starts: number[] = [];
    const frequencies: number[] = [];
    class FakeOscillator {
      type: OscillatorType = 'sine';
      frequency = { value: 0 };
      connect = vi.fn();
      disconnect = vi.fn();
      start = vi.fn(() => starts.push(1));
      stop = vi.fn();
      onended: (() => void) | null = null;
    }
    class FakeGain {
      gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
      connect = vi.fn();
      disconnect = vi.fn();
    }
    class FakeContext {
      state: AudioContextState = 'running';
      currentTime = 0;
      destination = {} as AudioDestinationNode;
      resume = vi.fn(async () => undefined);
      suspend = vi.fn(async () => undefined);
      close = vi.fn(async () => undefined);
      createGain = vi.fn(() => new FakeGain() as unknown as GainNode);
      createOscillator = vi.fn(() => {
        const osc = new FakeOscillator();
        Object.defineProperty(osc.frequency, 'value', {
          get: () => frequencies[frequencies.length - 1] ?? 0,
          set: (value) => frequencies.push(value),
        });
        return osc as unknown as OscillatorNode;
      });
    }
    vi.stubGlobal('AudioContext', FakeContext);
    const sound = new Sound({ music: false, sfx: true, reducedMotion: false });
    sound.cue('fire', 5);
    expect(starts).toHaveLength(0);
    sound.unlock();
    sound.cue('fire', 5);
    expect(starts).toHaveLength(2);
    expect(frequencies[0]).toBeCloseTo(comboFrequency(220, 5), 8);
    sound.settings = { music: false, sfx: false, reducedMotion: false };
    sound.cue('win', 6);
    expect(starts).toHaveLength(2);
  });

  it('plays sparse opt-in room tones without timer leaks across resume and stop', () => {
    vi.useFakeTimers();
    const starts: number[] = [];
    class FakeOscillator {
      type: OscillatorType = 'sine';
      frequency = { value: 0 };
      connect = vi.fn();
      disconnect = vi.fn();
      start = vi.fn(() => starts.push(1));
      stop = vi.fn();
      onended: (() => void) | null = null;
    }
    class FakeContext {
      state: AudioContextState = 'running';
      currentTime = 0;
      destination = {} as AudioDestinationNode;
      resume = vi.fn(async () => undefined);
      suspend = vi.fn(async () => undefined);
      close = vi.fn(async () => undefined);
      createGain = vi.fn(
        () =>
          ({
            gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
            connect: vi.fn(),
            disconnect: vi.fn(),
          }) as unknown as GainNode,
      );
      createOscillator = vi.fn(() => new FakeOscillator() as unknown as OscillatorNode);
    }
    vi.stubGlobal('AudioContext', FakeContext);
    const silent = new Sound({ music: false, sfx: true, reducedMotion: false });
    silent.resume();
    vi.advanceTimersByTime(11200);
    expect(starts).toHaveLength(0);

    const music = new Sound({ music: true, sfx: true, reducedMotion: false });
    music.resume();
    music.resume();
    vi.advanceTimersByTime(5600);
    expect(starts).toHaveLength(1);
    music.stop();
    vi.advanceTimersByTime(11200);
    expect(starts).toHaveLength(1);
    music.resume();
    vi.advanceTimersByTime(5600);
    expect(starts).toHaveLength(2);
    music.dispose();
    vi.useRealTimers();
  });
});
