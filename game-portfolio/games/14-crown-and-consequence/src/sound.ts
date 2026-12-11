import type { AudioSettings } from './platform';

type Cue = 'arrive' | 'quill' | 'choice' | 'seal' | 'wax' | 'crest';
type Voice = { source: AudioBufferSourceNode; gain: GainNode };

export class CourtSound {
  private context?: AudioContext;
  private generation = 0;
  private era = -1;
  private active = false;
  private beds: Voice[] = [];
  private effects = new Set<AudioBufferSourceNode>();
  private buffers = new Map<string, Promise<AudioBuffer>>();
  constructor(private settings: () => AudioSettings) {}

  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* The same events remain visible in the court. */
    }
  }

  private buffer(key: string) {
    const cached = this.buffers.get(key);
    if (cached) return cached;
    const context = this.context!;
    const loading = fetch(`./sound/${key}.ogg`).then(async (response) => {
      if (!response.ok) throw Error(response.statusText);
      return context.decodeAudioData(await response.arrayBuffer());
    });
    this.buffers.set(key, loading);
    void loading.catch(() => {
      if (this.buffers.get(key) === loading) this.buffers.delete(key);
    });
    return loading;
  }

  private retire(fade: number) {
    const time = this.context?.currentTime ?? 0;
    for (const { source, gain } of this.beds) {
      gain.gain.cancelScheduledValues(time);
      gain.gain.setTargetAtTime(0.0001, time, Math.max(0.005, fade / 5));
      source.stop(time + fade);
    }
    this.beds = [];
  }

  audience(era: number, motifOnly = false, entranceDelay = 0) {
    this.unlock();
    const generation = ++this.generation;
    this.active = true;
    if (this.era !== era) this.buffers.clear();
    this.era = era;
    this.retire(0.45);
    const context = this.context;
    if (!context || motifOnly) return;
    const entrance = context.currentTime + entranceDelay;
    for (const [family, enabled, volume] of [
      ['theme', this.settings().music, 0.6],
      ['room', this.settings().sfx, 0.52],
    ] as const) {
      if (!enabled) continue;
      void this.buffer(`${family}-${era}`)
        .then((buffer) => {
          if (generation !== this.generation) return;
          const source = context.createBufferSource(),
            gain = context.createGain();
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain).connect(context.destination);
          const start = Math.max(entrance, context.currentTime);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(volume, start + 0.5);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
          };
          source.start(start);
          this.beds.push({ source, gain });
        })
        .catch(() => {});
    }
  }

  cue(name: Cue, delay = 0) {
    const context = this.context;
    const generation = this.generation;
    if (!context || !this.active || !this.settings().sfx) return;
    void this.buffer(`${name}-${this.era}`)
      .then((buffer) => {
        if (generation !== this.generation || !this.settings().sfx) return;
        if (this.effects.size >= 5) {
          const oldest = this.effects.values().next().value;
          oldest?.stop();
          if (oldest) this.effects.delete(oldest);
        }
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(context.destination);
        source.onended = () => {
          this.effects.delete(source);
          source.disconnect();
        };
        source.start(context.currentTime + delay);
        this.effects.add(source);
        if (name === 'wax') {
          for (const { gain } of this.beds) {
            gain.gain.cancelScheduledValues(context.currentTime);
            gain.gain.setTargetAtTime(0.18, context.currentTime, 0.02);
            gain.gain.setTargetAtTime(0.55, context.currentTime + 0.35, 0.22);
          }
        }
      })
      .catch(() => {});
  }

  stop() {
    this.generation++;
    this.active = false;
    this.retire(0.03);
    for (const source of this.effects) source.stop();
    this.effects.clear();
    void this.context?.suspend().catch(() => {});
  }

  dispose() {
    this.stop();
    this.buffers.clear();
    void this.context?.close().catch(() => {});
  }
}
