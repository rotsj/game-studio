import type { AudioSettings } from './platform';
import { HERO } from './content';
import type { Run } from './rules';

// Stems share a continuous sixty-second transport. A scene change releases the old
// decoded beds after the fade, while the much smaller one-shots remain reusable.
export class Sound {
  private context?: AudioContext;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private stems = new Map<string, { source: AudioBufferSourceNode; gain: GainNode }>();
  private floor = -1;
  private decodeQueue: Promise<void> = Promise.resolve();
  private session = 0;
  private voices = 0;
  private recent = new Map<string, number>();
  private arrangement = '';
  private revision = 0;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* Captions and icons remain available. */
    }
  }
  private buffer(key: string) {
    let buffer = this.buffers.get(key);
    if (!buffer) {
      buffer = fetch(`./theatre/sound/${key}.ogg`)
        .then((r) => r.arrayBuffer())
        .then((b) => this.context!.decodeAudioData(b));
      this.buffers.set(key, buffer);
      buffer.catch(() => this.buffers.delete(key));
    }
    return buffer;
  }
  cue(key: string, level = 0.14) {
    const c = this.context;
    if (!c || !this.settings.sfx || c.state === 'closed' || this.voices >= (level >= 0.28 ? 9 : 6))
      return;
    const at = performance.now(),
      session = this.session;
    if (at - (this.recent.get(key) ?? -Infinity) < 85) return;
    this.recent.set(key, at);
    this.voices++;
    void this.buffer(key)
      .then((buffer) => {
        if (
          c.state !== 'running' ||
          this.session !== session ||
          !this.settings.sfx ||
          performance.now() - at > 550
        ) {
          this.voices--;
          return;
        }
        const source = c.createBufferSource(),
          gain = c.createGain();
        source.buffer = buffer;
        gain.gain.value = level;
        source.connect(gain);
        gain.connect(c.destination);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          this.voices--;
        };
        source.start();
      })
      .catch(() => {
        this.voices--;
      });
  }
  arrangementFor(g: Run, floor: number) {
    const c = this.context;
    if (!c || c.state !== 'running') return;
    const f = (floor + g.stage.biome) % 4,
      wave = g.phase === 'wave';
    if (f !== this.floor) {
      this.floor = f;
      for (const old of this.buffers.keys())
        if (/^(air|bass|theme)-/.test(old) && !old.endsWith('-' + f)) this.buffers.delete(old);
    }
    const keys: string[] = [];
    if (this.settings.music) {
      keys.push('bass-' + f);
      if (g.heroes.length < 9) keys.push('theme-' + f);
    }
    if (this.settings.sfx && wave) keys.push('air-' + f);
    const id = keys.join('/');
    if (id === this.arrangement) return;
    this.arrangement = id;
    const rev = ++this.revision;
    for (const [k, s] of this.stems)
      if (!keys.includes(k)) {
        s.gain.gain.cancelScheduledValues(c.currentTime);
        s.gain.gain.setTargetAtTime(0, c.currentTime, 0.075);
        s.source.stop(c.currentTime + 0.4);
        this.stems.delete(k);
      }
    for (const k of keys)
      if (!this.stems.has(k))
        this.decodeQueue = this.decodeQueue
          .then(async () => {
            if (rev !== this.revision) return;
            const buffer = await this.buffer(k);
            if (rev !== this.revision) {
              if (f !== this.floor) this.buffers.delete(k);
              return;
            }
            const source = c.createBufferSource(),
              gain = c.createGain();
            source.buffer = buffer;
            source.loop = true;
            source.connect(gain);
            gain.connect(c.destination);
            gain.gain.value = 0;
            gain.gain.setTargetAtTime(k.startsWith('air') ? 0.055 : 0.075, c.currentTime, 0.11);
            source.onended = () => {
              source.disconnect();
              gain.disconnect();
            };
            source.start(0, c.currentTime % buffer.duration);
            this.stems.set(k, { source, gain });
          })
          .catch(() => {});
  }
  observe(a: Run, b: Run) {
    // Prioritise the binding bell even when several attacks share the same fixed step.
    if (a.captive !== b.captive)
      this.cue(
        b.captive === 'safe'
          ? 'recover'
          : b.captive === 'carried'
            ? 'seal'
            : b.log.some((line) => line.includes('second rescue'))
              ? 'break'
              : 'escape',
        0.45,
      );
    if (a.phase !== b.phase)
      this.cue(
        b.phase === 'lost'
          ? 'loss'
          : b.phase === 'won'
            ? 'win'
            : b.phase === 'build'
              ? 'party'
              : 'gate',
        0.28,
      );
    for (const hero of b.heroes) {
      const h = a.heroes.find((old) => old.uid === hero.uid);
      const role = HERO[hero.kind];
      if (!h)
        this.cue(
          role.boss
            ? 'boss'
            : role.flying
              ? 'wing'
              : role.hidden
                ? 'stealth'
                : role.engineer
                  ? 'engineer'
                  : role.armor > 1
                    ? 'armor'
                    : 'step',
          0.11,
        );
      else if (hero.hp > h.hp) this.cue('heal');
      else
        for (const status of ['burn', 'poison', 'root', 'slow'] as const)
          if (hero[status] > 0 && h[status] <= 0) this.cue(status, 0.085);
    }
    for (const f of b.fixtures) {
      const old = a.fixtures.find((o) => o.uid === f.uid);
      if (old && f.cool > old.cool + 0.15) this.cue(f.id, 0.1);
    }
  }
  stop() {
    this.arrangement = '';
    this.revision++;
    this.session++;
    for (const s of this.stems.values()) s.source.stop();
    this.stems.clear();
    void this.context?.suspend().catch(() => {});
  }
  resume() {
    this.unlock();
  }
  dispose() {
    this.stop();
    this.buffers.clear();
    void this.context?.close().catch(() => {});
  }
}
