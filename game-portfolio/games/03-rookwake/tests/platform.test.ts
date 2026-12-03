import { afterEach, describe, it, expect, vi } from 'vitest';
import { defaultAudio, readStored, Sound, writeStored } from '../src/platform';
const valid = (v: unknown): v is { version: 2; score: number } =>
  !!v &&
  typeof v === 'object' &&
  (v as { version: number }).version === 2 &&
  Number.isFinite((v as { score: number }).score);
afterEach(() => vi.unstubAllGlobals());

const audio = {
  contexts: [] as FakeAudioContext[],
  oscillators: [] as FakeOscillator[],
  reset() {
    this.contexts = [];
    this.oscillators = [];
  },
};
class FakeOscillator {
  type: OscillatorType = 'sine';
  frequency = { value: 0 };
  onended: (() => void) | null = null;
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
  constructor() {
    audio.oscillators.push(this);
  }
}
class FakeGain {
  gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
  connect = vi.fn();
  disconnect = vi.fn();
}
class FakeAudioContext {
  state: AudioContextState = 'running';
  currentTime = 0;
  destination = {} as AudioDestinationNode;
  resume = vi.fn(async () => {});
  suspend = vi.fn(async () => {});
  close = vi.fn(async () => {});
  constructor() {
    audio.contexts.push(this);
  }
  createOscillator() {
    return new FakeOscillator() as unknown as OscillatorNode;
  }
  createGain() {
    return new FakeGain() as unknown as GainNode;
  }
}
function installAudio(legacyOnly = false) {
  audio.reset();
  vi.stubGlobal(
    'window',
    legacyOnly ? { webkitAudioContext: FakeAudioContext } : { AudioContext: FakeAudioContext },
  );
}
describe('local persistence boundary', () => {
  it('keeps background music opt-in while retaining tactile effects', () => {
    expect(defaultAudio()).toMatchObject({ music: false, sfx: true });
  });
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

describe('lantern audio', () => {
  afterEach(() => vi.useRealTimers());

  it('raises the combo bell one semitone per chain step and respects muted effects', () => {
    installAudio();
    const sound = new Sound({ music: false, sfx: true, reducedMotion: false });
    sound.unlock();
    sound.combo(3);
    expect(audio.oscillators.map((osc) => osc.frequency.value)).toEqual([
      expect.closeTo(440 * 2 ** (2 / 12), 8),
      expect.closeTo(880 * 2 ** (2 / 12), 8),
    ]);
    const muted = new Sound({ music: false, sfx: false, reducedMotion: false });
    muted.unlock();
    muted.combo(3);
    expect(audio.oscillators).toHaveLength(2);
  });

  it('uses Safari legacy AudioContext and can stop music without cutting a final cue', () => {
    vi.useFakeTimers();
    installAudio(true);
    const sound = new Sound({ music: true, sfx: true, reducedMotion: false });
    sound.resume();
    expect(audio.contexts).toHaveLength(1);
    expect(audio.contexts[0].resume).toHaveBeenCalledOnce();
    sound.stopMusic();
    vi.advanceTimersByTime(1000);
    expect(audio.oscillators).toHaveLength(0);
    expect(audio.contexts[0].suspend).not.toHaveBeenCalled();
    sound.combo(1);
    expect(audio.oscillators).toHaveLength(2);
    sound.stop();
    expect(audio.contexts[0].suspend).toHaveBeenCalledOnce();
  });
});
