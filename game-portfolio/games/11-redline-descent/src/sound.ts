import type { AudioSettings } from './platform';

const counts = {
  fire: 5,
  hit: 4,
  latch: 3,
  bank: 3,
  hurt: 3,
  warning: 2,
  guardian: 2,
  pin: 3,
  empty: 2,
  chain: 2,
  exit: 1,
  lost: 1,
  won: 1,
};
type Cue = keyof typeof counts;
type Voice = { source: AudioBufferSourceNode; gain: GainNode };
export class Sound {
  private ctx?: AudioContext;
  private urls = new Map<string, Promise<AudioBuffer>>();
  private voices = new Set<AudioBufferSourceNode>();
  private stems: Voice[] = [];
  private mix?: GainNode;
  private percussion?: GainNode;
  private chamber = false;
  private order = new Map<Cue, number>();
  private scene = '';
  private generation = 0;
  private effectsGeneration = 0;
  constructor(public settings: AudioSettings) {}
  private buffer(name: string) {
    let buf = this.urls.get(name);
    if (!buf) {
      const ctx = this.ctx!;
      buf = fetch(new URL('./mine/sound/' + name + '.ogg', document.baseURI))
        .then((response) => {
          if (!response.ok) throw Error(response.statusText);
          return response.arrayBuffer();
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .catch((error) => {
          this.urls.delete(name);
          throw error;
        });
      this.urls.set(name, buf);
    }
    return buf;
  }
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.mix = this.ctx.createGain();
        this.mix.connect(this.ctx.destination);
        if (this.settings.sfx)
          for (const id of ['fire-0', 'hit-0', 'chain-0', 'pin-0'])
            void this.buffer(id).catch(() => {});
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      /* The visual signals remain independently available. */
    }
  }
  cue(kind: Cue, x = 50) {
    if (!this.settings.sfx || !this.ctx || this.voices.size >= 9) return;
    const generation = this.effectsGeneration,
      ctx = this.ctx;
    const n = this.order.get(kind) ?? 0;
    this.order.set(kind, n + 1);
    void this.buffer(kind + '-' + (n % counts[kind]))
      .then((buffer) => {
        if (
          generation !== this.effectsGeneration ||
          ctx.state === 'suspended' ||
          !this.settings.sfx ||
          this.voices.size >= 9
        )
          return;
        const source = ctx.createBufferSource(),
          gain = ctx.createGain(),
          pan = ctx.createStereoPanner();
        source.buffer = buffer;
        gain.gain.value = kind === 'fire' ? 0.72 : 0.62;
        pan.pan.value = Math.max(-0.75, Math.min(0.75, (x - 50) / 65));
        source.connect(gain);
        gain.connect(pan);
        pan.connect(ctx.destination);
        this.voices.add(source);
        source.onended = () => {
          this.voices.delete(source);
          source.disconnect();
          gain.disconnect();
          pan.disconnect();
        };
        const now = ctx.currentTime;
        if (this.mix) {
          this.mix.gain.cancelScheduledValues(now);
          this.mix.gain.setTargetAtTime(0.48, now, 0.012);
          this.mix.gain.setTargetAtTime(1, now + 0.09, 0.15);
        }
        source.start();
      })
      .catch(() => {});
  }
  environment(biome: number, chamber = false) {
    if (!this.ctx) return;
    this.chamber = chamber;
    if (this.percussion)
      this.percussion.gain.setTargetAtTime(chamber ? 0 : 1, this.ctx.currentTime, 0.065);
    const key = [biome, this.settings.music, this.settings.sfx].join('/');
    if (this.scene === key) return;
    this.scene = key;
    const generation = ++this.generation,
      ctx = this.ctx,
      now = ctx.currentTime;
    for (const { source, gain } of this.stems) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.07);
      source.stop(now + 0.4);
    }
    this.stems = [];
    this.percussion = undefined;
    const wanted = [
      this.settings.music ? 'score-' + biome : '',
      this.settings.sfx ? 'air-' + biome : '',
    ].filter(Boolean);
    for (const name of this.urls.keys())
      if (/^(score|air)-/.test(name) && !wanted.includes(name)) this.urls.delete(name);
    for (const name of wanted)
      void this.buffer(name)
        .then((buffer) => {
          if (generation !== this.generation) return;
          const source = ctx.createBufferSource(),
            gain = ctx.createGain();
          source.buffer = buffer;
          source.loop = true;
          let parts: ChannelSplitterNode | undefined, kick: GainNode | undefined;
          if (name.startsWith('score')) {
            parts = ctx.createChannelSplitter(2);
            kick = ctx.createGain();
            kick.gain.value = this.chamber ? 0 : 1;
            this.percussion = kick;
            source.connect(parts);
            parts.connect(gain, 0);
            parts.connect(kick, 1);
            kick.connect(gain);
          } else source.connect(gain);
          gain.connect(this.mix!);
          gain.gain.value = 0;
          gain.gain.setTargetAtTime(name.startsWith('score') ? 0.5 : 0.8, ctx.currentTime, 0.18);
          source.onended = () => {
            parts?.disconnect();
            kick?.disconnect();
            source.disconnect();
            gain.disconnect();
          };
          source.start();
          this.stems.push({ source, gain });
        })
        .catch(() => {});
  }
  stop() {
    this.scene = '';
    this.generation++;
    this.effectsGeneration++;
    for (const { source } of this.stems) source.stop();
    this.stems = [];
    this.percussion = undefined;
    for (const source of this.voices) source.stop();
    void this.ctx?.suspend().catch(() => {});
  }
}
