import type { AudioSettings } from './platform';

type Bed = { source: AudioBufferSourceNode; gain: GainNode };
export class StudioSound {
  private ctx?: AudioContext;
  private family = -1;
  private generation = 0;
  private beds: Bed[] = [];
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private cues = new Set<AudioBufferSourceNode>();
  private variation = 0;
  constructor(readonly settings: AudioSettings) {}
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      /* Independent visual cues also work without audio output. */
    }
  }
  private read(id: string) {
    const cached = this.buffers.get(id);
    if (cached) return cached;
    const context = this.ctx!;
    const buffer = fetch('./audio/' + id + '.ogg')
      .then((r) => {
        if (!r.ok) throw Error('Unavailable audio');
        return r.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data));
    this.buffers.set(id, buffer);
    buffer.catch(() => this.buffers.delete(id));
    return buffer;
  }
  private fadeBeds() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const { source, gain } of this.beds) {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, 0.045);
      source.stop(t + 0.21);
    }
    this.beds = [];
  }
  room(family: number) {
    const active = this.settings.music ? family : -1;
    if (active === this.family) return;
    this.family = active;
    const generation = ++this.generation;
    if (active < 0 || !this.ctx) {
      this.fadeBeds();
      return;
    }
    const ids = ['music-' + active, 'paper-' + active];
    void Promise.all(ids.map((id) => this.read(id)))
      .then((buffers) => {
        ids.forEach((id) => this.buffers.delete(id));
        if (generation !== this.generation || !this.ctx) return;
        const c = this.ctx,
          at = c.currentTime;
        this.fadeBeds();
        buffers.forEach((buffer, i) => {
          const source = c.createBufferSource(),
            gain = c.createGain();
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain);
          gain.connect(c.destination);
          gain.gain.setValueAtTime(0, at);
          gain.gain.linearRampToValueAtTime(i === 0 ? 0.36 : 0.31, at + 0.28);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
          };
          source.start(at);
          this.beds.push({ source, gain });
        });
      })
      .catch(() => {
        if (generation === this.generation) this.fadeBeds();
      });
  }
  cue(name: string, variants = 1) {
    if (!this.settings.sfx || !this.ctx) return;
    const generation = this.generation;
    const id =
      name +
      (variants === 1
        ? ''
        : '-' + String.fromCharCode(97 + (this.variation++ % variants)));
    void this.read(id)
      .then((buffer) => {
        if (!this.ctx || generation !== this.generation || !this.settings.sfx)
          return;
        const c = this.ctx,
          source = c.createBufferSource(),
          gain = c.createGain();
        if (this.cues.size >= 5) {
          const oldest = this.cues.values().next().value!;
          this.cues.delete(oldest);
          oldest.stop();
        }
        source.buffer = buffer;
        source.connect(gain);
        gain.connect(c.destination);
        gain.gain.value = 0.45;
        for (const bed of this.beds) {
          bed.gain.gain.cancelScheduledValues(c.currentTime);
          bed.gain.gain.setTargetAtTime(0.14, c.currentTime, 0.015);
          bed.gain.gain.setTargetAtTime(0.33, c.currentTime + 0.13, 0.09);
        }
        source.onended = () => {
          this.cues.delete(source);
          source.disconnect();
          gain.disconnect();
        };
        this.cues.add(source);
        source.start();
      })
      .catch(() => {});
  }
  pause() {
    this.room(-1);
    this.generation++;
    for (const source of this.cues) source.stop();
    this.cues.clear();
  }
}
