import type { AudioSettings } from './platform';
import type { State } from './rules';

const cues = [
  'ticket',
  'grill',
  'oven',
  'pot',
  'ready',
  'scrub',
  'serve',
  'burn',
  'blackout',
  'loss',
  'wait',
  'denied',
  'open',
  'close',
  'win',
] as const;
type Cue = (typeof cues)[number];
const rooms = ['quiet', 'crowded', 'grill-loop', 'oven-loop', 'pot-loop'] as const;
const lengths: Record<string, number> = { market: 64, rush: 60, midnight: 72 };
const media = (name: string) => './bistro/' + name + '.m4a';

export class Sound {
  private ctx?: AudioContext;
  private mix?: GainNode;
  private banks = new Map<string, Promise<AudioBuffer>>();
  private loops = new Map<string, AudioBufferSourceNode>();
  private desired = new Map<string, { name: string }>();
  private calls = new Set<AudioBufferSourceNode>();
  private generation = 0;
  private unlocked = false;
  constructor(public settings: AudioSettings) {}

  unlock() {
    this.unlocked = true;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.mix = this.ctx.createGain();
        this.mix.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      /* The pass also displays every call. */
    }
  }

  private load(name: string) {
    let pending = this.banks.get(name);
    if (!pending) {
      pending = fetch(media(name)).then(async (response) => {
        if (!response.ok) throw Error('Kitchen recording unavailable');
        return this.ctx!.decodeAudioData(await response.arrayBuffer());
      });
      this.banks.set(name, pending);
      void pending.catch(() => {
        if (this.banks.get(name) === pending) this.banks.delete(name);
      });
    }
    return pending;
  }

  async cue(name: Cue, chain = 1) {
    if (!this.settings.sfx || !this.ctx || !this.unlocked) return;
    const generation = this.generation;
    try {
      const bank = await this.load('calls');
      if (generation !== this.generation || this.ctx.state !== 'running' || this.calls.size >= 5)
        return;
      const src = this.ctx.createBufferSource(),
        gain = this.ctx.createGain();
      src.buffer = bank;
      gain.gain.value = 0.44;
      if (name === 'serve') src.playbackRate.value = 2 ** (Math.min(chain - 1, 8) / 12);
      src.connect(gain).connect(this.ctx.destination);
      this.calls.add(src);
      src.onended = () => {
        this.calls.delete(src);
        src.disconnect();
        gain.disconnect();
      };
      const now = this.ctx.currentTime;
      this.mix!.gain.cancelScheduledValues(now);
      this.mix!.gain.setValueAtTime(0.5, now);
      this.mix!.gain.linearRampToValueAtTime(1, now + 0.34);
      src.start(0, cues.indexOf(name), 0.91);
    } catch {
      /* Audio may be unavailable in a restricted browsing context. */
    }
  }

  private async layer(key: string, name: string, offset: number, length: number, level: number) {
    if (this.desired.get(key)?.name === name || !this.ctx) return;
    this.drop(key);
    const request = { name };
    this.desired.set(key, request);
    try {
      const bank = await this.load(key === 'score' ? name : 'room');
      if (this.desired.get(key) !== request) return;
      const src = this.ctx.createBufferSource(),
        gain = this.ctx.createGain();
      src.buffer = bank;
      src.loop = true;
      src.loopStart = offset;
      src.loopEnd = Math.min(bank.duration, offset + length);
      gain.gain.value = level;
      src.connect(gain).connect(this.mix!);
      src.onended = () => {
        src.disconnect();
        gain.disconnect();
      };
      this.loops.set(key, src);
      src.start(0, offset);
    } catch {
      if (this.desired.get(key) === request) this.desired.delete(key);
    }
  }

  private drop(key: string) {
    this.loops.get(key)?.stop();
    this.loops.delete(key);
    if (key === 'score') {
      const old = this.desired.get(key);
      if (old) this.banks.delete(old.name);
    }
    this.desired.delete(key);
  }

  service(g: State) {
    if (!this.unlocked) return;
    const crowded = Object.values(g.jobs).filter(Boolean).length >= 2 || g.family === 'rush';
    const track =
      g.family === 'blackout'
        ? 'midnight'
        : g.family === 'rush' || g.family === 'vip'
          ? 'rush'
          : 'market';
    if (this.settings.music) void this.layer('score', track, 0, lengths[track], 0.42);
    else this.drop('score');
    for (const [i, name] of rooms.entries()) {
      const on =
        i < 2 ? i === Number(crowded) : !!g.jobs[(['grill', 'oven', 'pot'] as const)[i - 2]];
      if (on && this.settings.sfx) void this.layer(name, name, 4 * i, 4, i < 2 ? 0.105 : 0.14);
      else this.drop(name);
    }
  }
  stop(suspend = true) {
    this.generation++;
    for (const key of [...this.desired.keys()]) this.drop(key);
    for (const src of this.calls) src.stop();
    if (suspend && this.ctx?.state === 'running') void this.ctx.suspend().catch(() => {});
  }
}
