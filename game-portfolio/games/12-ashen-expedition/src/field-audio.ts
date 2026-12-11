import type { AudioSettings } from './platform';
import { BIOMES, type Run } from './rules';
import { classes } from './dungeon-view';

type Voice = { source: AudioBufferSourceNode; gain: GainNode };
export class FieldAudio {
  private ctx?: AudioContext;
  private samples = new Map<string, Promise<AudioBuffer>>();
  private lanes = new Map<string, Voice>();
  private voices: AudioBufferSourceNode[] = [];
  private scene = '';
  private serial = 0;
  private count = 0;
  private duck?: GainNode;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (!this.duck) {
        this.duck = this.ctx.createGain();
        this.duck.connect(this.ctx.destination);
      }
      void this.ctx.resume().catch(() => {});
    } catch {
      /* The chart and labels remain available without an audio device. */
    }
  }
  private sample(name: string) {
    let sample = this.samples.get(name);
    if (!sample) {
      sample = fetch('./sound/' + name + '.ogg')
        .then((r) => {
          if (!r.ok) throw Error('Missing local audio');
          return r.arrayBuffer();
        })
        .then((bytes) => this.ctx!.decodeAudioData(bytes));
      this.samples.set(name, sample);
      sample.catch(() => this.samples.delete(name));
    }
    return sample;
  }
  cue(id: string, variant?: number) {
    if (!this.settings.sfx || !this.ctx) return;
    const name = id + '-' + (variant ?? this.count++ % 4),
      ticket = this.serial;
    void this.sample(name)
      .then((buf) => {
        const c = this.ctx!;
        if (ticket !== this.serial || !this.settings.sfx || c.state !== 'running') return;
        if (this.voices.length >= 5) this.voices[0].stop();
        const src = c.createBufferSource();
        src.buffer = buf;
        src.connect(c.destination);
        this.voices.push(src);
        src.onended = () => {
          src.disconnect();
          this.voices = this.voices.filter((v) => v !== src);
        };
        if (this.duck) {
          const g = this.duck.gain;
          g.cancelScheduledValues(c.currentTime);
          g.setValueAtTime(0.57, c.currentTime);
          g.linearRampToValueAtTime(1, c.currentTime + 0.38);
        }
        src.start();
      })
      .catch(() => {});
  }
  motif(r: Run) {
    this.cue('motif', classes.indexOf(r.player.classId));
  }
  room(r: Run) {
    if (!this.ctx) return;
    const b = BIOMES.indexOf(r.biome);
    const wanted =
      this.settings.music && r.status === 'active'
        ? [
            'score-' + b,
            ...(r.player.light > 0 && !r.enemies.some((e) => e.aim) ? ['room-' + b] : []),
          ]
        : [];
    const scene = wanted.join('|');
    if (scene === this.scene) return;
    this.scene = scene;
    const c = this.ctx;
    for (const [name, v] of this.lanes)
      if (!wanted.includes(name)) {
        v.gain.gain.cancelScheduledValues(c.currentTime);
        v.gain.gain.setTargetAtTime(0, c.currentTime, 0.12);
        v.source.stop(c.currentTime + 0.6);
        this.lanes.delete(name);
        this.samples.delete(name);
      }
    for (const name of wanted)
      if (!this.lanes.has(name))
        void this.sample(name)
          .then((buf) => {
            if (!this.scene.split('|').includes(name) || this.lanes.has(name)) return;
            const source = c.createBufferSource(),
              gain = c.createGain();
            source.buffer = buf;
            source.loop = true;
            gain.gain.value = 0;
            gain.gain.setTargetAtTime(0.72, c.currentTime, 0.15);
            source.connect(gain);
            gain.connect(this.duck!);
            source.onended = () => {
              source.disconnect();
              gain.disconnect();
            };
            this.lanes.set(name, { source, gain });
            source.start();
          })
          .catch(() => {});
  }
  stop() {
    this.serial++;
    this.scene = '';
    for (const [name, v] of this.lanes) {
      v.source.stop();
      this.samples.delete(name);
    }
    this.lanes.clear();
    for (const s of this.voices) s.stop();
    this.voices = [];
    void this.ctx?.suspend().catch(() => {});
  }
}
