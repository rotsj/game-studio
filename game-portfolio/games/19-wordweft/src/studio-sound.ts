import type { AudioSettings } from './platform';
const variants = {
  correct: 1,
  select: 2,
  place: 4,
  pencil: 2,
  cross: 3,
  knot: 2,
  erase: 1,
  undo: 1,
  check: 1,
  hint: 1,
  won: 1,
  lost: 1,
  sprint: 1,
  pen: 1,
  page: 1,
  low: 1,
};
export type Cue = keyof typeof variants;
type Voice = { source: AudioBufferSourceNode; gain: GainNode };
export class StudioSound {
  private context?: AudioContext;
  private decoder?: OfflineAudioContext;
  private cues = new Map<string, Promise<AudioBuffer>>();
  private voices = new Set<AudioBufferSourceNode>();
  private layers: Voice[] = [];
  private generation = 0;
  private book = -1;
  private counts: Partial<Record<Cue, number>> = {};
  constructor(public settings: AudioSettings) {}
  unlock() {
    if (!this.settings.music && !this.settings.sfx) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running')
        void this.context.resume().catch(() => {});
    } catch {
      /* The same feedback is visible on the loom. */
    }
  }
  private async buffer(name: string) {
    const response = await fetch('./studio/sound/' + name + '.ogg');
    if (!response.ok) throw new Error('Audio unavailable');
    this.decoder ??= new OfflineAudioContext(1, 1, 22050);
    return this.decoder.decodeAudioData(await response.arrayBuffer());
  }
  private voice(buffer: AudioBuffer, loop: boolean, volume: number) {
    const c = this.context!;
    const source = c.createBufferSource(),
      gain = c.createGain();
    source.buffer = buffer;
    source.loop = loop;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(c.destination);
    source.start();
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      this.voices.delete(source);
    };
    return { source, gain };
  }
  cue(name: Cue) {
    if (!this.settings.sfx || !this.context || document.hidden) return;
    const generation = this.generation;
    const n = this.counts[name] ?? 0;
    this.counts[name] = n + 1;
    const file = name + '-' + ((n % variants[name]) + 1);
    let load = this.cues.get(file);
    if (!load) {
      load = this.buffer(file);
      this.cues.set(file, load);
    }
    void load
      .then((buffer) => {
        if (
          this.generation !== generation ||
          this.context?.state !== 'running' ||
          !this.settings.sfx
        )
          return;
        if (this.voices.size >= 4) {
          const oldest = this.voices.values().next().value!;
          this.voices.delete(oldest);
          oldest.stop();
        }
        const { source } = this.voice(buffer, false, 0.83);
        this.voices.add(source);
        if (name === 'won' || name === 'knot' || name === 'cross') {
          const t = this.context.currentTime;
          for (const v of this.layers) {
            v.gain.gain.cancelScheduledValues(t);
            v.gain.gain.setTargetAtTime(0.12, t, 0.015);
            v.gain.gain.setTargetAtTime(0.54, t + 0.24, 0.13);
          }
        }
      })
      .catch(() => this.cues.delete(file));
  }
  enter(book: number) {
    this.unlock();
    if (this.book === book) return;
    this.fade(0.32);
    this.book = book;
    const gen = ++this.generation;
    const startBeds = () => {
      if (this.generation !== gen || document.hidden) return;
      for (const [kind, enabled] of [
        ['book', this.settings.music],
        ['room', this.settings.sfx],
      ] as const) {
        if (!enabled || !this.context) continue;
        void this.buffer(kind + '-' + (book + 1))
          .then((buffer) => {
            if (this.generation !== gen || !this.context || document.hidden)
              return;
            const v = this.voice(buffer, true, 0);
            v.gain.gain.linearRampToValueAtTime(
              0.54,
              this.context.currentTime + 0.36,
            );
            this.layers.push(v);
          })
          .catch(() => {});
      }
    };
    // Give the new board its first paint before decoding either long stem.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (typeof requestIdleCallback === 'function')
          requestIdleCallback(startBeds, { timeout: 850 });
        else setTimeout(startBeds, 100);
      }),
    );
  }
  private fade(seconds: number) {
    if (!this.context) return;
    const t = this.context.currentTime;
    for (const v of this.layers) {
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setTargetAtTime(0, t, Math.max(0.001, seconds / 5));
      v.source.stop(t + seconds);
    }
    this.layers = [];
  }
  settle() {
    this.fade(0.35);
    this.book = -1;
    this.generation++;
  }
  stop() {
    this.generation++;
    this.book = -1;
    this.fade(0);
    for (const s of this.voices) s.stop();
    this.voices.clear();
    void this.context?.suspend().catch(() => {});
  }
  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
}
