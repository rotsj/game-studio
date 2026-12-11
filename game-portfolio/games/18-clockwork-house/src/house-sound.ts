import type { AudioSettings } from './platform';
import { gateOpen, type Action, type State } from './rules';

type Voice = {
  media: HTMLAudioElement;
  source: MediaElementAudioSourceNode;
  gain: GainNode;
};
export class HouseSound {
  private ctx?: AudioContext;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private roomVoices: Voice[] = [];
  private generation = 0;
  private family = -1;
  private playing = false;
  private voices = new Set<AudioBufferSourceNode>();
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended')
        void this.ctx.resume().catch(() => {});
    } catch {
      /* Silent play remains available. */
    }
  }
  private buffer(id: string) {
    let result = this.buffers.get(id);
    if (!result) {
      const ctx = this.ctx!;
      result = fetch('./atelier/sound/' + id + '.ogg')
        .then((r) => {
          if (!r.ok) throw Error(id);
          return r.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes));
      this.buffers.set(id, result);
      void result.catch(() => this.buffers.delete(id));
    }
    return result;
  }
  private async effect(type: string, variant: number, level = 0.36) {
    const ctx = this.ctx;
    if (!ctx || !this.settings.sfx) return;
    const gen = this.generation;
    try {
      const data = await this.buffer(type + '-' + (variant % 3));
      if (
        gen !== this.generation ||
        !this.settings.sfx ||
        this.voices.size >= 6
      )
        return;
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = data;
      gain.gain.value = level;
      source.connect(gain);
      gain.connect(ctx.destination);
      this.voices.add(source);
      source.onended = () => {
        this.voices.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start();
    } catch {
      /* No beat depends on device decoding support. */
    }
  }
  change(before: State, after: State, a: Action) {
    const n = after.turn;
    if (after.status === 'lost') {
      void this.effect('alarm', n, 0.47);
      return;
    }
    if (after.status === 'won') {
      void this.effect('escape', n, 0.48);
      return;
    }
    if (after.key !== before.key) void this.effect('key', n, 0.43);
    else if (after.relic !== before.relic) void this.effect('memory', n, 0.44);
    const cue =
      after.crate !== before.crate
        ? 'crate'
        : a === 'interact'
          ? after.at !== before.at
            ? 'lift'
            : 'lever'
          : a === 'lamp'
            ? 'lamp'
            : a === 'chime'
              ? 'bell'
              : a === 'wait'
                ? 'beat'
                : 'step';
    void this.effect(cue, n);
    if (cue !== 'lever' && gateOpen(after) !== gateOpen(before))
      void this.effect('lever', n, 0.23);
  }
  rewind(n: number) {
    void this.effect('rewind', n);
  }
  confirm() {
    void this.effect('beat', 0, 0.23);
  }
  private fade() {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const { media, source, gain } of this.roomVoices.splice(0)) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.11);
      window.setTimeout(() => {
        media.pause();
        media.removeAttribute('src');
        media.load();
        source.disconnect();
        gain.disconnect();
      }, 550);
    }
  }
  resume(wing: number) {
    this.unlock();
    const family = wing % 5;
    if (this.playing && this.family === family) return;
    this.playing = true;
    this.family = family;
    this.fade();
    ++this.generation;
    if (!this.settings.music || !this.ctx) return;
    const ctx = this.ctx;
    for (const [name, level] of [
      ['room', 0.2],
      ['waltz', 0.21],
    ] as const) {
      const media = new Audio(
        './atelier/sound/' + name + '-' + family + '.ogg',
      );
      media.loop = true;
      const source = ctx.createMediaElementSource(media);
      const gain = ctx.createGain();
      source.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(level, ctx.currentTime, 0.23);
      this.roomVoices.push({ media, source, gain });
      void media.play().catch(() => {});
    }
  }
  stop() {
    this.playing = false;
    this.generation++;
    this.fade();
    for (const source of this.voices) source.stop();
  }
}
