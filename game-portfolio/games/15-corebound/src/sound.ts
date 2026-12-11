import type { AudioSettings } from './platform';

type Cue =
  | 'launch'
  | 'drive'
  | 'wall'
  | 'ore'
  | 'armor'
  | 'anchor'
  | 'glass'
  | 'splitter'
  | 'volatile'
  | 'gravity'
  | 'collapse'
  | 'bank'
  | 'fail'
  | 'switch';
type Bed = { source: AudioBufferSourceNode; gain: GainNode };

// Decode only the current world's stems. Small event samples share decoded buffers.
export class Sound {
  private context?: AudioContext;
  private bus?: GainNode;
  private output?: DynamicsCompressorNode;
  private beds: Bed[] = [];
  private voices = new Set<AudioBufferSourceNode>();
  private samples = new Map<string, Promise<AudioBuffer>>();
  private rotation = new Map<Cue, number>();
  private last = new Map<Cue, number>();
  private currentStems?: { stratum: number; buffers: Promise<AudioBuffer[]> };
  private epoch = 0;
  private world = -1;
  constructor(public settings: AudioSettings) {}
  unlock() {
    if (!this.settings.music && !this.settings.sfx) return;
    try {
      if (!this.context) {
        const c = (this.context = new AudioContext());
        this.output = c.createDynamicsCompressor();
        this.output.threshold.value = -8;
        this.output.ratio.value = 7;
        this.output.connect(c.destination);
        this.bus = c.createGain();
        this.bus.connect(this.output);
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* The visual signals remain available without an audio device. */
    }
  }
  private async decode(name: string) {
    const r = await fetch('./sound/' + name + '.ogg');
    if (!r.ok) throw Error('Missing local audio ' + name);
    return this.context!.decodeAudioData(await r.arrayBuffer());
  }
  private sample(name: string) {
    let promise = this.samples.get(name);
    if (!promise) {
      promise = this.decode(name).catch((e) => {
        this.samples.delete(name);
        throw e;
      });
      this.samples.set(name, promise);
    }
    return promise;
  }
  async cue(type: Cue) {
    const c = this.context;
    if (!c || !this.settings.sfx || c.state === 'closed') return;
    const at = performance.now();
    if (at - (this.last.get(type) ?? -1000) < (type === 'collapse' ? 85 : 28)) return;
    this.last.set(type, at);
    const n = this.rotation.get(type) ?? 0;
    this.rotation.set(type, (n + 1) % 3);
    const epoch = this.epoch;
    try {
      const data = await this.sample(type + '-' + n);
      if (!this.settings.sfx || epoch !== this.epoch || this.voices.size >= 9) return;
      const source = c.createBufferSource(),
        gain = c.createGain();
      source.buffer = data;
      gain.gain.value = type === 'wall' ? 0.3 : type === 'collapse' ? 0.45 : 0.76;
      source.connect(gain);
      gain.connect(this.output!);
      this.voices.add(source);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        this.voices.delete(source);
      };
      if (this.bus) {
        const level = this.bus.gain;
        level.cancelScheduledValues(c.currentTime);
        level.setTargetAtTime(0.42, c.currentTime, 0.014);
        level.setTargetAtTime(1, c.currentTime + 0.12, 0.14);
      }
      source.start();
    } catch {
      /* A temporarily unavailable cue can be retried on the next contact. */
    }
  }
  private fadeBeds(seconds: number) {
    const c = this.context;
    for (const bed of this.beds) {
      if (c) {
        bed.gain.gain.cancelScheduledValues(c.currentTime);
        bed.gain.gain.setTargetAtTime(0.001, c.currentTime, seconds / 5);
        bed.source.stop(c.currentTime + seconds);
      }
    }
    this.beds = [];
  }
  resume(stratum: number) {
    this.unlock();
    const c = this.context;
    if (!c || this.world === stratum) return;
    const epoch = ++this.epoch;
    this.world = stratum;
    if (this.settings.sfx) {
      for (const cue of ['launch-0', 'drive-0', 'ore-0', 'wall-0', 'switch-0', 'bank-0'])
        void this.sample(cue).catch(() => {});
    }
    if (!this.settings.music) return;
    if (this.currentStems?.stratum !== stratum) {
      const buffers = Promise.all(
        ['score', 'cavern'].map((name) => this.decode(name + '-' + stratum)),
      );
      this.currentStems = { stratum, buffers };
    }
    void this.currentStems.buffers
      .then((buffers) => {
        if (this.epoch !== epoch || this.world !== stratum || !this.settings.music) return;
        this.fadeBeds(0.6);
        this.beds = buffers.map((buffer, i) => {
          const source = c.createBufferSource(),
            gain = c.createGain();
          source.buffer = buffer;
          source.loop = true;
          source.connect(gain);
          gain.connect(this.bus!);
          gain.gain.setValueAtTime(0.001, c.currentTime);
          gain.gain.linearRampToValueAtTime(i ? 0.48 : 0.5, c.currentTime + 0.6);
          source.onended = () => {
            source.disconnect();
            gain.disconnect();
            source.buffer = null;
          };
          source.start();
          return { source, gain };
        });
      })
      .catch(() => {
        if (this.currentStems?.stratum === stratum) this.currentStems = undefined;
      });
  }
  finish() {
    this.world = -1;
    this.fadeBeds(0.22);
    const epoch = this.epoch;
    setTimeout(() => {
      if (this.epoch === epoch && this.world === -1) this.stop();
    }, 1300);
  }
  stop() {
    ++this.epoch;
    this.world = -1;
    // Stop immediately on suspension; suspended clocks cannot complete a fade.
    for (const bed of this.beds) bed.source.stop();
    this.beds = [];
    for (const voice of this.voices) voice.stop();
    void this.context?.suspend().catch(() => {});
  }
}
