import bankData from './bank.json';
import type { Family } from './sim/rules';
import type { AudioSettings } from './platform';

type Region = { first: number; length: number; loop?: number[] };
const bank: Record<string, Region> = bankData;
const rate = 48000;

type Voice = { source: AudioBufferSourceNode; gain: GainNode };

export class Instrument {
  private context?: AudioContext;
  private decoded?: AudioBuffer;
  private preparing?: Promise<void>;
  private voices = new Set<Voice>();
  private held = new Map<number, Voice>();
  private room?: HTMLAudioElement;
  private roomGain?: GainNode;
  private family?: Family;
  constructor(public settings: AudioSettings) {}

  prepare() {
    this.preparing ??= (async () => {
      const file = await fetch('./instrument/bells.ogg');
      if (!file.ok) throw new Error('Bell bank unavailable');
      const decoder = new OfflineAudioContext(1, 1, rate);
      this.decoded = await decoder.decodeAudioData(await file.arrayBuffer());
    })().catch(() => {
      this.preparing = undefined;
    });
    return this.preparing;
  }

  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* The visual score also supports silent play. */
    }
  }

  private voice(name: string, level: number, sustain = false, delay = 0) {
    const ctx = this.context,
      region = bank[name];
    if (!ctx || !this.decoded || !this.settings.sfx || !region) return;
    if (this.voices.size >= 12) {
      const disposable = [...this.voices].find((v) => ![...this.held.values()].includes(v));
      if (disposable) {
        disposable.source.stop();
        disposable.gain.disconnect();
        this.voices.delete(disposable);
      }
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = this.decoded;
    gain.gain.value = level;
    source.connect(gain).connect(ctx.destination);
    const voice = { source, gain };
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    if (sustain && region.loop) {
      source.loop = true;
      source.loopStart = (region.first + region.loop[0]) / rate;
      source.loopEnd = (region.first + region.loop[1]) / rate;
      source.start(ctx.currentTime + delay, region.first / rate);
    } else source.start(ctx.currentTime + delay, region.first / rate, region.length / rate);
    return voice;
  }

  strike(pad: number, variant: 'soft' | 'normal' | 'accent' | 'sustain', duration = 0) {
    this.release(pad);
    const voice = this.voice(pad + '-' + variant, 0.5, variant === 'sustain');
    if (voice && variant === 'sustain') {
      if (duration > 0) this.cut(voice, duration);
      else this.held.set(pad, voice);
    }
    this.duck();
  }

  private cut(voice: Voice, delay = 0) {
    const at = this.context!.currentTime + delay;
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setTargetAtTime(0.0001, at, 0.009);
    voice.source.stop(at + 0.045);
  }

  release(pad: number) {
    const voice = this.held.get(pad);
    if (voice) this.cut(voice);
    this.held.delete(pad);
  }

  cue(name: string, level = 0.2, delay = 0) {
    this.voice(name, level, false, delay);
  }

  private duck() {
    if (!this.roomGain || !this.context) return;
    const gain = this.roomGain.gain,
      t = this.context.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(0.24, t, 0.012);
    gain.setTargetAtTime(0.65, t + 0.18, 0.16);
  }

  resume(family: Family) {
    this.unlock();
    if (!this.context || !this.settings.music) return;
    if (!this.room) {
      this.room = new Audio();
      this.room.loop = true;
      this.roomGain = this.context.createGain();
      this.roomGain.gain.value = 0.65;
      this.context
        .createMediaElementSource(this.room)
        .connect(this.roomGain)
        .connect(this.context.destination);
    }
    if (this.family !== family) {
      this.room.src = './instrument/room-' + family + '.ogg';
      this.family = family;
    }
    void this.room.play().catch(() => {});
  }

  stop() {
    this.room?.pause();
    this.held.clear();
    for (const voice of this.voices) this.cut(voice);
  }

  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
}
