import type { AudioSettings } from './platform';
import type { City } from './city';
import { art, seasonOf, summaryStats } from './maquette';

type Loop = { name: string; source: AudioBufferSourceNode; gain: GainNode };
export class CoastSound {
  private context?: AudioContext;
  private active = false;
  private desired = ['', ''];
  private loops: (Loop | undefined)[] = [];
  private requests = new Map<string, Promise<AudioBuffer>>();
  private voices: AudioBufferSourceNode[] = [];
  private ticket = 0;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* The ledger supplies all action feedback visually. */
    }
  }
  private buffer(name: string) {
    let task = this.requests.get(name);
    if (!task) {
      task = fetch(art('audio/' + name + '.ogg'))
        .then((r) => {
          if (!r.ok) throw Error('Sound unavailable');
          return r.arrayBuffer();
        })
        .then((b) => this.context!.decodeAudioData(b));
      this.requests.set(name, task);
      task.catch(() => this.requests.delete(name));
    }
    return task;
  }
  cue(name: string) {
    const c = this.context;
    if (!c || !this.settings.sfx || document.hidden) return;
    const generation = this.ticket;
    void this.buffer(name)
      .then((b) => {
        if (!this.settings.sfx || generation !== this.ticket || c.state !== 'running') return;
        if (this.voices.length >= 5) this.voices.shift()?.stop();
        const s = c.createBufferSource(),
          g = c.createGain();
        s.buffer = b;
        g.gain.value = 0.6;
        s.connect(g).connect(c.destination);
        this.voices.push(s);
        s.onended = () => {
          this.voices = this.voices.filter((v) => v !== s);
          s.disconnect();
          g.disconnect();
        };
        for (const loop of this.loops)
          if (loop) {
            loop.gain.gain.cancelScheduledValues(c.currentTime);
            loop.gain.gain.setTargetAtTime(0.19, c.currentTime, 0.028);
            loop.gain.gain.setTargetAtTime(0.43, c.currentTime + 0.17, 0.16);
          }
        s.start();
      })
      .catch(() => {});
  }
  coast(city: City) {
    this.active = true;
    const c = this.context;
    if (!c || !this.settings.music) return;
    const s = summaryStats(city);
    const desired = [
      'season-' + seasonOf(city),
      'ambience-' + (city.disaster ? 3 : s.commerce > 0 ? 2 : s.res ? 1 : 0),
    ];
    desired.forEach((name, channel) => {
      if (name === this.desired[channel]) return;
      this.desired[channel] = name;
      void this.buffer(name)
        .then((b) => {
          if (!this.active || !this.settings.music || this.desired[channel] !== name) return;
          const old = this.loops[channel],
            now = c.currentTime;
          if (old) {
            old.gain.gain.setTargetAtTime(0.0001, now, 0.13);
            old.source.stop(now + 0.65);
            this.requests.delete(old.name);
          }
          const source = c.createBufferSource(),
            gain = c.createGain();
          source.buffer = b;
          source.loop = true;
          source.connect(gain).connect(c.destination);
          gain.gain.value = 0.0001;
          gain.gain.setTargetAtTime(0.43, now, 0.18);
          source.start(now, now % b.duration);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
          };
          this.loops[channel] = { name, source, gain };
        })
        .catch(() => {
          if (this.desired[channel] === name) this.desired[channel] = '';
        });
    });
  }
  stop() {
    this.active = false;
    this.ticket++;
    this.desired = ['', ''];
    for (const l of this.loops) {
      l?.source.stop();
      if (l) this.requests.delete(l.name);
    }
    this.loops = [];
    for (const v of this.voices) v.stop();
    this.voices = [];
  }
}
