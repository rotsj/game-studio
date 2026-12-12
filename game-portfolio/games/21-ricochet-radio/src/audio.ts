import cues from './cues.json';
import type { AudioSettings } from './platform';

export type Cue = keyof typeof cues;
type Loop = { source: AudioBufferSourceNode; gain: GainNode };

export class CabinetAudio {
  private ctx?: AudioContext;
  private mechanics?: AudioBuffer;
  private loading?: Promise<void>;
  private generation = 0;
  private musicBus?: GainNode;
  private loops: Loop[] = [];
  private station = -1;
  private voices = new Set<AudioBufferSourceNode>();
  constructor(public settings: AudioSettings) {}

  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      if (!this.musicBus) {
        this.musicBus = this.ctx.createGain();
        this.musicBus.connect(this.ctx.destination);
      }
      if (!this.mechanics && this.settings.sfx && !this.loading)
        this.loading = this.load('mechanics')
          .then((b) => {
            this.mechanics = b;
          })
          .catch(() => {})
          .finally(() => {
            this.loading = undefined;
          });
    } catch {
      /* The engraved indicators work without a sound device. */
    }
  }

  private async load(name: string) {
    const response = await fetch('./cabinet/' + name + '.m4a');
    if (!response.ok) throw Error('Audio unavailable');
    return this.ctx!.decodeAudioData(await response.arrayBuffer());
  }

  play(name: Cue, x = 180, volume = 0.6) {
    const ctx = this.ctx;
    if (!ctx || !this.mechanics || !this.settings.sfx || ctx.state !== 'running') return;
    if (this.voices.size >= 8) {
      const oldest = this.voices.values().next().value!;
      this.voices.delete(oldest);
      oldest.stop();
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = this.mechanics;
    gain.gain.value = volume;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.74, Math.min(0.74, (x - 180) / 220));
    source.connect(gain).connect(pan).connect(ctx.destination);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    source.start(0, cues[name][0], cues[name][1]);
    if (name.startsWith('note') || name === 'drain') {
      const bus = this.musicBus!.gain;
      bus.cancelScheduledValues(ctx.currentTime);
      bus.setValueAtTime(0.32, ctx.currentTime);
      bus.setTargetAtTime(1, ctx.currentTime + 0.14, 0.09);
    }
  }

  tune(family: number) {
    this.unlock();
    if (!this.ctx || !this.settings.music || this.station === family) return;
    this.station = family;
    const gen = ++this.generation;
    void Promise.all([this.load('ident-' + family), this.load('room-' + (family % 2))])
      .then((buffers) => {
        if (gen !== this.generation) return;
        this.fadeLoops();
        const c = this.ctx!;
        this.loops = buffers.map((buffer, i) => {
          const source = c.createBufferSource(),
            gain = c.createGain();
          source.buffer = buffer;
          source.loop = true;
          gain.gain.setValueAtTime(0, c.currentTime);
          gain.gain.linearRampToValueAtTime(i ? 0.36 : 0.32, c.currentTime + 0.22);
          source.connect(gain).connect(this.musicBus!);
          source.start();
          return { source, gain };
        });
      })
      .catch(() => {
        if (gen === this.generation) this.station = -1;
      });
  }

  private fadeLoops(immediate = false) {
    for (const { source, gain } of this.loops) {
      const now = this.ctx!.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.05);
      source.stop(now + (immediate ? 0 : 0.22));
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
    }
    this.loops = [];
  }

  stop(silence = true) {
    this.generation++;
    this.station = -1;
    this.fadeLoops(silence);
    if (silence) {
      for (const voice of this.voices) voice.stop();
      if (this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
    }
  }
}
