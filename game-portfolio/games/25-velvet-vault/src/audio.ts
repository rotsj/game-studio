import cues from './cues.json';
import type { AudioSettings } from './platform';

type Cue = keyof typeof cues;
const url = (name: string) =>
  new URL(`auction/${name}.m4a`, document.baseURI).href;

export class AuctionSound {
  private context?: AudioContext;
  private bank?: Promise<AudioBuffer | undefined>;
  private room?: HTMLAudioElement;
  private music?: HTMLAudioElement;
  private wing = -1;
  private enabled = false;
  private generation = 0;
  private active = new Set<AudioBufferSourceNode>();
  private variant = { roll: 0, latch: 0 };
  private duckTimer?: number;

  constructor(public settings: AudioSettings) {}

  unlock() {
    this.enabled = true;
    if (!this.settings.sfx) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running')
        void this.context.resume().catch(() => {});
      this.bank ??= fetch(url('mechanism'))
        .then((r) => r.arrayBuffer())
        .then((bytes) => this.context!.decodeAudioData(bytes))
        .catch(() => {
          this.bank = undefined;
          return undefined;
        });
    } catch {
      /* Muted or unavailable audio leaves all state cues visible. */
    }
  }

  cue(key: Cue | 'roll' | 'latch') {
    if (!this.settings.sfx || !this.enabled) return;
    this.unlock();
    const id =
      key === 'roll' || key === 'latch'
        ? (`${key}${this.variant[key]++ % (key === 'roll' ? 3 : 2)}` as Cue)
        : key;
    const generation = this.generation;
    void this.bank?.then((buffer) => {
      const ctx = this.context;
      if (
        !buffer ||
        !ctx ||
        generation !== this.generation ||
        !this.settings.sfx
      )
        return;
      if (this.active.size >= 4) this.active.values().next().value?.stop();
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = 0.42;
      source.buffer = buffer;
      source.connect(gain).connect(ctx.destination);
      this.active.add(source);
      source.onended = () => {
        this.active.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      source.start(0, cues[id][0], cues[id][1]);
    });
    if (key === 'miss' || key === 'lose') this.duck();
  }

  duck() {
    this.mix(0.26);
    clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => this.mix(1), 700);
  }

  private mix(level: number) {
    if (this.music) this.music.volume = 0.48 * level;
    if (this.room) this.room.volume = 0.32 * level;
  }

  scene(wing: number, playing: boolean) {
    if (!this.enabled) return;
    if (playing && this.settings.music && this.wing !== wing) {
      this.music?.pause();
      this.music = new Audio(url(`score-${wing}`));
      this.music.loop = true;
      this.music.volume = 0.48;
      this.wing = wing;
    }
    if (playing && this.settings.sfx && !this.room) {
      this.room = new Audio(url('projector'));
      this.room.loop = true;
      this.room.volume = 0.32;
    }
    for (const [el, on] of [
      [this.music, this.settings.music],
      [this.room, this.settings.sfx],
    ] as const) {
      if (!el) continue;
      if (playing && on && el.paused) void el.play().catch(() => {});
      if (!playing || !on) el.pause();
    }
  }

  stop() {
    this.generation++;
    for (const voice of this.active) voice.stop();
    this.music?.pause();
    this.room?.pause();
    clearTimeout(this.duckTimer);
    this.mix(1);
  }
}
