import type { AudioSettings } from './platform';
import cues from '../public/score/cues.json';
import type { Kind } from './rules';

type Cue = keyof typeof cues;

// The score streams one family at a time. Only the short, shared cue reel is decoded.
export class Instrument {
  private context?: AudioContext;
  private reel?: AudioBuffer;
  private loading?: Promise<void>;
  private bank?: GainNode;
  private active = new Set<AudioBufferSourceNode>();
  private streams = new Map<string, HTMLAudioElement>();
  private back = false;
  private generation = 0;
  private duckTimer?: ReturnType<typeof setTimeout>;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (!this.bank) {
        this.bank = this.context.createGain();
        this.bank.connect(this.context.destination);
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
      if (!this.loading && this.settings.sfx) {
        const c = this.context;
        this.loading = fetch('./score/utterances.m4a')
          .then((r) => r.arrayBuffer())
          .then((b) => c.decodeAudioData(b))
          .then((b) => {
            this.reel = b;
          })
          .catch(() => {
            this.loading = undefined;
          });
      }
    } catch {
      /* The board has a visual equivalent for every signal. */
    }
  }
  cue(name: Cue, length = 1) {
    if (!this.settings.sfx || !this.context || !this.bank) return;
    const c = this.context;
    if (!this.reel) {
      const requested = performance.now(),
        gen = this.generation;
      void this.loading?.then(() => {
        if (gen === this.generation && this.reel && performance.now() - requested < 160)
          this.cue(name, length);
      });
      return;
    }
    const oldest = this.active.values().next().value;
    if (this.active.size >= 6 && oldest) {
      oldest.stop();
      this.active.delete(oldest);
    }
    const voice = c.createBufferSource();
    voice.buffer = this.reel;
    voice.playbackRate.value = 2 ** (Math.min(11, length - 1) / 12);
    voice.connect(this.bank);
    this.active.add(voice);
    voice.onended = () => {
      this.active.delete(voice);
      voice.disconnect();
    };
    const [at, seconds] = cues[name];
    voice.start(0, at, seconds);
    for (const [id, audio] of this.streams) audio.volume = id === 'chapel' ? 0.2 : 0.25;
    clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => {
      for (const [id, audio] of this.streams) audio.volume = id === 'chapel' ? 0.35 : 0.46;
    }, 300);
  }
  backtrack() {
    this.back = !this.back;
    this.cue(this.back ? 'back1' : 'back2');
  }
  scene(family?: Kind) {
    const desired = [this.settings.music && family, this.settings.sfx && family && 'chapel'].filter(
      Boolean,
    ) as string[];
    for (const [id, audio] of this.streams) {
      if (desired.includes(id)) continue;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      this.streams.delete(id);
    }
    for (const id of desired) {
      if (this.streams.has(id)) continue;
      const audio = new Audio('./score/' + id + '.m4a');
      audio.loop = true;
      audio.volume = id === 'chapel' ? 0.35 : 0.46;
      this.streams.set(id, audio);
      void audio.play().catch(() => {});
    }
  }
  silence() {
    this.generation++;
    clearTimeout(this.duckTimer);
    this.scene();
    for (const source of this.active) source.stop();
    this.active.clear();
  }
}
