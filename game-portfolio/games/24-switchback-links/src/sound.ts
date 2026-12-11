import type { AudioSettings } from './platform';
import cues from './cues.json';

type Bed = { key: string; source: AudioBufferSourceNode; volume: GainNode };
type Cue = keyof typeof cues;
export class Sound {
  private context?: AudioContext;
  private mix?: GainNode;
  private contacts?: AudioBuffer;
  private bankPending = false;
  private voices = new Set<AudioBufferSourceNode>();
  private beds = new Map<string, Bed>();
  private wanted = new Map<string, string>();
  private rotation = 0;
  constructor(public settings: AudioSettings) {}
  private async decode(name: string) {
    const response = await fetch('./grounds/' + name + '.m4a');
    if (!response.ok) throw Error('Missing course audio');
    return this.context!.decodeAudioData(await response.arrayBuffer());
  }
  unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.mix = this.context.createGain();
        this.mix.connect(this.context.destination);
      }
      void this.context.resume().catch(() => {});
      if (!this.contacts && !this.bankPending && (this.settings.sfx || this.settings.music)) {
        this.bankPending = true;
        void this.decode('contacts')
          .then((b) => {
            this.contacts = b;
          })
          .catch(() => {})
          .finally(() => {
            this.bankPending = false;
          });
      }
    } catch {
      /* Audio is optional on platforms without Web Audio. */
    }
  }
  play(id: Cue) {
    const ctx = this.context,
      bank = this.contacts;
    if (
      !ctx ||
      !(id === 'result' ? this.settings.music : this.settings.sfx) ||
      this.voices.size >= 5
    )
      return;
    // The opening gesture can arrive while the local contact bank is decoding.
    if (!bank) {
      if (id === 'soft' || id === 'hard' || id === 'punch') {
        const tap = ctx.createOscillator(),
          level = ctx.createGain();
        tap.type = 'triangle';
        tap.frequency.setValueAtTime(id === 'hard' ? 750 : 410, ctx.currentTime);
        tap.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.045);
        level.gain.setValueAtTime(0.07, ctx.currentTime);
        level.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.055);
        tap.connect(level);
        level.connect(ctx.destination);
        tap.start();
        tap.stop(ctx.currentTime + 0.06);
        tap.onended = () => {
          tap.disconnect();
          level.disconnect();
        };
      }
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = bank;
    src.connect(ctx.destination);
    const [offset, duration] = cues[id];
    this.voices.add(src);
    src.onended = () => {
      this.voices.delete(src);
      src.disconnect();
    };
    src.start(0, offset, duration);
    if (this.mix) {
      const g = this.mix.gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(0.62, ctx.currentTime, 0.018);
      g.setTargetAtTime(1, ctx.currentTime + 0.12, 0.14);
    }
  }
  strike(power: number) {
    this.play(power > 0.43 ? 'hard' : 'soft');
  }
  bank() {
    this.play((['rail0', 'rail1', 'rail2'] as const)[this.rotation++ % 3]);
  }
  click() {
    this.play('punch');
  }
  private track(bus: string, key: string, level: number) {
    const ctx = this.context;
    if (!ctx || this.wanted.get(bus) === key) return;
    this.wanted.set(bus, key);
    const fadeOut = () => {
      const previous = this.beds.get(bus);
      if (!previous) return;
      previous.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      previous.source.stop(ctx.currentTime + 0.58);
      this.beds.delete(bus);
    };
    if (!key) {
      fadeOut();
      return;
    }
    void this.decode(key)
      .then((buffer) => {
        if (this.wanted.get(bus) !== key || this.beds.get(bus)?.key === key) return;
        fadeOut();
        const source = ctx.createBufferSource(),
          volume = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        source.connect(volume);
        volume.connect(this.mix!);
        volume.gain.setValueAtTime(0, ctx.currentTime);
        volume.gain.setTargetAtTime(level, ctx.currentTime, 0.16);
        source.start();
        source.onended = () => {
          source.disconnect();
          volume.disconnect();
        };
        this.beds.set(bus, { source, key, volume });
      })
      .catch(() => {
        if (this.wanted.get(bus) === key) this.wanted.delete(bus);
      });
  }
  resume(family: number) {
    this.unlock();
    this.track('air', this.settings.sfx ? 'air' + (family < 3 ? 0 : 1) : '', 0.2);
    this.track('music', this.settings.music ? 'theme' + Math.floor(family / 2) : '', 0.22);
  }
  stopBeds() {
    this.wanted.clear();
    for (const b of this.beds.values()) b.source.stop();
    this.beds.clear();
  }
  stop() {
    this.stopBeds();
    for (const source of this.voices) source.stop();
    this.voices.clear();
    void this.context?.suspend().catch(() => {});
  }
}
