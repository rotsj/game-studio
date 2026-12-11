export type StudioCue =
  | 'select'
  | 'clay'
  | 'stoke'
  | 'vent'
  | 'fire'
  | 'crack'
  | 'exact'
  | 'near'
  | 'synergy'
  | 'win'
  | 'fail';
type Loop = { source: AudioBufferSourceNode; gain: GainNode };
const arrangements = ['kiln', 'rain', 'marimba', 'porcelain'];

export class StudioSound {
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private rounds = new Map<StudioCue, number>();
  private voices: AudioBufferSourceNode[] = [];
  private loops = new Map<string, Loop>();
  private wanted = new Set<string>();
  private pending = new Set<string>();
  private generation = 0;
  private since: number;
  private bed: GainNode;
  constructor(private context: AudioContext) {
    this.bed = context.createGain();
    this.bed.connect(context.destination);
    this.since = context.currentTime;
  }
  private load(name: string) {
    let entry = this.buffers.get(name);
    if (!entry) {
      entry = fetch('./audio/' + name + '.ogg')
        .then((response) => {
          if (!response.ok) throw Error('Cue unavailable');
          return response.arrayBuffer();
        })
        .then((bytes) => this.context.decodeAudioData(bytes))
        .catch(() => {
          this.buffers.delete(name);
          return null;
        });
      this.buffers.set(name, entry);
    }
    return entry;
  }
  async cue(name: StudioCue, chain: number, delay: number) {
    const variant = this.rounds.get(name) ?? 0;
    this.rounds.set(name, 1 - variant);
    const generation = this.generation;
    const when = this.context.currentTime + delay;
    const clip = await this.load(name + '-' + variant);
    if (
      !clip ||
      generation !== this.generation ||
      this.context.state !== 'running'
    )
      return;
    if (this.voices.length >= 6) this.voices.shift()?.stop();
    const source = this.context.createBufferSource();
    source.buffer = clip;
    if (name === 'exact' || name === 'win' || name === 'fire')
      source.playbackRate.value = 2 ** ((Math.max(1, chain) - 1) / 12);
    source.connect(this.context.destination);
    this.voices.push(source);
    source.onended = () => {
      source.disconnect();
      this.voices = this.voices.filter((v) => v !== source);
    };
    source.start(Math.max(when, this.context.currentTime));
    const now = this.context.currentTime;
    this.bed.gain.cancelScheduledValues(now);
    this.bed.gain.setTargetAtTime(0.48, now, 0.025);
    this.bed.gain.setTargetAtTime(1, Math.max(when, now) + 0.23, 0.14);
  }
  room(chapter: number, selected: boolean, enabled: boolean) {
    const desired = enabled
      ? [
          arrangements[chapter === 1 ? 1 : 0],
          ...(selected ? [arrangements[chapter === 2 ? 3 : 2]] : []),
        ]
      : [];
    this.wanted = new Set(desired);
    for (const [name, loop] of this.loops) {
      if (!this.wanted.has(name)) {
        const now = this.context.currentTime;
        loop.gain.gain.setTargetAtTime(0, now, 0.04);
        loop.source.stop(now + 0.16);
        this.loops.delete(name);
        this.buffers.delete(name);
      }
    }
    for (const name of desired)
      if (!this.loops.has(name) && !this.pending.has(name))
        void this.loop(name);
  }
  private async loop(name: string) {
    this.pending.add(name);
    const clip = await this.load(name);
    this.pending.delete(name);
    if (!clip || !this.wanted.has(name)) {
      this.buffers.delete(name);
      return;
    }
    const source = this.context.createBufferSource(),
      gain = this.context.createGain();
    source.buffer = clip;
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = clip.duration;
    source.connect(gain);
    gain.connect(this.bed);
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.8, this.context.currentTime, 0.11);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(0, (this.context.currentTime - this.since) % clip.duration);
    this.loops.set(name, { source, gain });
  }
  silenceEffects() {
    this.generation++;
    for (const voice of this.voices) voice.stop();
    this.voices = [];
  }
  stop() {
    this.silenceEffects();
    this.room(0, false, false);
  }
}
