import type { AudioSettings } from './platform';
type Voice = { source: AudioBufferSourceNode; gain: GainNode };
export class Sound {
  private ctx?: AudioContext;
  private active = false;
  private beds = new Map<string, Voice>();
  private wanted = new Set<string>();
  private pending = new Map<string, Promise<AudioBuffer>>();
  private impulses = new Set<Voice>();
  private session = 0;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      /* Silent play. */
    }
  }
  private read(name: string) {
    let promise = this.pending.get(name);
    if (!promise) {
      promise = fetch('./sound/' + name + '.m4a')
        .then((r) => {
          if (!r.ok) throw Error('Missing audio');
          return r.arrayBuffer();
        })
        .then((b) => this.ctx!.decodeAudioData(b));
      this.pending.set(name, promise);
      promise.catch(() => this.pending.delete(name));
    }
    return promise;
  }
  private voice(b: AudioBuffer, gain: number, loop: boolean) {
    const ctx = this.ctx!,
      source = ctx.createBufferSource(),
      g = ctx.createGain();
    source.buffer = b;
    source.loop = loop;
    g.gain.value = gain;
    source.connect(g);
    g.connect(ctx.destination);
    const v = { source, gain: g };
    source.onended = () => {
      source.disconnect();
      g.disconnect();
      this.impulses.delete(v);
    };
    return v;
  }
  cue(name: string, rate = 1) {
    if (!this.ctx || !this.settings.sfx) return;
    const generation = this.session;
    void this.read(name)
      .then((b) => {
        if (
          !this.ctx ||
          !this.settings.sfx ||
          generation !== this.session ||
          this.impulses.size >= 5
        )
          return;
        const voice = this.voice(b, 0.33, false);
        voice.source.playbackRate.value = rate;
        this.impulses.add(voice);
        voice.source.start();
        const now = this.ctx.currentTime;
        for (const [key, bed] of this.beds) {
          const level = key.startsWith('water') ? 0.18 : 0.22;
          bed.gain.gain.cancelScheduledValues(now);
          bed.gain.gain.setTargetAtTime(level * 0.55, now, 0.018);
          bed.gain.gain.setTargetAtTime(level, now + 0.2, 0.16);
        }
      })
      .catch(() => {});
  }
  waters(region: number, depth: number, phase: string) {
    if (!this.active || !this.ctx) return;
    const names = new Set<string>();
    if (this.settings.sfx) names.add('water-' + Math.min(2, Math.floor(region / 2 + depth / 140)));
    if (this.settings.music) names.add(phase === 'ascent' ? 'ascent' : 'descent');
    const now = this.ctx.currentTime;
    for (const name of this.wanted)
      if (!names.has(name)) {
        const v = this.beds.get(name);
        if (v) {
          v.gain.gain.setTargetAtTime(0.0001, now, 0.12);
          v.source.stop(now + 0.55);
          this.beds.delete(name);
        }
        this.pending.delete(name);
      }
    const previous = this.wanted;
    this.wanted = names;
    for (const name of names)
      if (!previous.has(name)) {
        const session = this.session;
        void this.read(name)
          .then((b) => {
            if (
              !this.active ||
              session !== this.session ||
              !this.wanted.has(name) ||
              this.beds.has(name)
            )
              return;
            const v = this.voice(b, 0, true);
            this.beds.set(name, v);
            v.source.start();
            v.gain.gain.setTargetAtTime(
              name.startsWith('water') ? 0.18 : 0.22,
              this.ctx!.currentTime,
              0.2,
            );
          })
          .catch(() => {});
      }
  }
  stop() {
    this.active = false;
    this.session++;
    for (const v of [...this.beds.values(), ...this.impulses]) v.source.stop();
    for (const name of this.wanted) this.pending.delete(name);
    this.beds.clear();
    this.wanted.clear();
    this.impulses.clear();
    void this.ctx?.suspend().catch(() => {});
  }
  resume() {
    this.unlock();
    this.active = true;
  }
}
