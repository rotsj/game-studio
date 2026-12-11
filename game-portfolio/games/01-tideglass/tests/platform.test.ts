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
  it('lets the initial offline install cache the stems before playback requests them', async () => {
    vi.useFakeTimers();
    let finishInstall!: () => void;
    const requested: string[] = [];
    class Context {
      state: AudioContextState = 'running';
      destination = {} as AudioDestinationNode;
      resume = async () => undefined;
      suspend = async () => undefined;
      close = async () => undefined;
      decodeAudioData = async () => ({} as AudioBuffer);
      createGain() {
        return { gain: { value: 0 }, connect() {}, disconnect() {} } as unknown as GainNode;
      }
      createBufferSource() {
        return { buffer: null, loop: false, onended: null, connect() {}, disconnect() {}, start() {}, stop() {} } as unknown as AudioBufferSourceNode;
      }
    }
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('document', { baseURI: 'https://example.test/games/tideglass/' });
    vi.stubGlobal('navigator', { serviceWorker: { controller: null, addEventListener: (_: string, callback: () => void) => { finishInstall = callback; }, removeEventListener() {} } });
    vi.stubGlobal('fetch', async (url: URL) => {
      requested.push(url.pathname);
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    });
    try {
      const sound = new Sound({ music: true, sfx: false, reducedMotion: false });
      sound.resume();
      sound.startMusic();
      await vi.advanceTimersByTimeAsync(0);
      expect(requested).toEqual([]);
      finishInstall();
      await vi.advanceTimersByTimeAsync(0);
      expect(requested).toEqual(expect.arrayContaining([
        '/games/tideglass/audio/sea-bed.ogg',
        '/games/tideglass/audio/harbour-bed.ogg',
        '/games/tideglass/audio/harbour-music.ogg',
      ]));
      sound.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
  it('limits overlapping effects and discards a pending effect on pause', async () => {
    let started = 0;
    let stopped = 0;
    let finishFetch: ((response: unknown) => void) | undefined;
    class Context {
      state: AudioContextState = 'running';
      destination = {} as AudioDestinationNode;
      resume = async () => undefined;
      suspend = async () => undefined;
      close = async () => undefined;
      decodeAudioData = async () => ({} as AudioBuffer);
      createGain() {
        return { gain: { value: 0 }, connect() {}, disconnect() {} } as unknown as GainNode;
      }
      createBufferSource() {
        return {
          buffer: null, loop: false, onended: null, connect() {}, disconnect() {},
          start() { started++; }, stop() { stopped++; },
        } as unknown as AudioBufferSourceNode;
      }
    }
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('document', { baseURI: 'https://example.test/games/tideglass/' });
    vi.stubGlobal('fetch', (url: URL) => {
      if (url.pathname.endsWith('blocked-1.ogg')) return new Promise((resolve) => { finishFetch = resolve; });
      return Promise.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    });
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
    const sound = new Sound({ music: false, sfx: true, reducedMotion: false });
    sound.resume();
    for (let i = 0; i < 5; i++) sound.event('linked', 1);
    await flush();
    expect(started).toBe(5);
    expect(stopped).toBe(1);
    sound.event('blocked', 1);
    sound.stop();
    expect(stopped).toBe(5);
    finishFetch!({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
    await flush();
    expect(started).toBe(5);
    sound.dispose();
  });
  it('starts the score only after a legal-release signal and honours pause and mute', async () => {
    const requested: string[] = [];
    const playing: string[] = [];
    class Context {
      state: AudioContextState = 'running';
      destination = {} as AudioDestinationNode;
      resume = async () => { this.state = 'running'; };
      suspend = async () => { this.state = 'suspended'; };
      close = async () => undefined;
      decodeAudioData = async (data: ArrayBuffer) => data as unknown as AudioBuffer;
      createGain() {
        return { gain: { value: 0 }, connect() {}, disconnect() {} } as unknown as GainNode;
      }
      createBufferSource() {
        const source = {
          buffer: null as unknown as AudioBuffer, loop: false, onended: null,
          connect() {}, disconnect() {},
          start() { playing.push(source.buffer as unknown as string); },
          stop() {},
        };
        return source as unknown as AudioBufferSourceNode;
      }
    }
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('document', { baseURI: 'https://example.test/games/tideglass/' });
    vi.stubGlobal('fetch', async (url: URL) => {
      requested.push(url.pathname);
      return { ok: true, arrayBuffer: async () => url.pathname as unknown as ArrayBuffer };
    });
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
    const sound = new Sound({ music: true, sfx: true, reducedMotion: false });
    sound.resume();
    await flush();
    expect(playing).toEqual(expect.arrayContaining([
      '/games/tideglass/audio/sea-bed.ogg', '/games/tideglass/audio/harbour-bed.ogg',
    ]));
    expect(requested.some((url) => url.endsWith('harbour-music.ogg'))).toBe(false);
    sound.startMusic();
    await flush();
    expect(playing).toContain('/games/tideglass/audio/harbour-music.ogg');
    sound.stop();
    sound.settings = { music: false, sfx: false, reducedMotion: false };
    sound.resume();
    sound.event('success');
    await flush();
    expect(requested.some((url) => url.endsWith('completion-1.ogg'))).toBe(false);
    sound.dispose();
  });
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
