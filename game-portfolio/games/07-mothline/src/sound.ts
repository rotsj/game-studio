import type { AudioSettings } from './platform';
import type { Route } from './rules';

export class Sound {
  private context?: AudioContext;
  private bus?: DynamicsCompressorNode;
  private duck?: ReturnType<typeof setTimeout>;
  private running = false;
  private route?: Route;
  private wave = false;
  private beds: HTMLAudioElement[] = [];
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private counts = new Map<string, number>();
  private played = new Map<string, number>();
  private voices = 0;
  private generation = 0;
  constructor(public settings: AudioSettings) {}
  unlock() {
    if (!this.settings.sfx && !this.settings.music) return;
    try {
      this.context ??= new AudioContext();
      if (!this.bus) {
        this.bus = this.context.createDynamicsCompressor();
        this.bus.threshold.value = -12;
        this.bus.ratio.value = 5;
        this.bus.connect(this.context.destination);
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* Audio availability never gates the garden. */
    }
  }
  scene(route: Route, wave: boolean) {
    if (this.route !== route) {
      this.clearBeds();
      this.route = route;
    }
    this.wave = wave;
    if (!this.running || !this.settings.music) return;
    if (!this.beds.length) {
      this.beds = ['idle', 'wave'].map((stem) => {
        const a = new Audio('./nocturne/' + route + '-' + stem + '.ogg');
        a.loop = true;
        a.volume = 0.65;
        return a;
      });
    }
    const [idle, flight] = this.beds;
    if (idle.paused) void idle.play().catch(() => {});
    if (wave && flight.paused) {
      const sync = () => {
        if (Number.isFinite(flight.duration))
          flight.currentTime = idle.currentTime % flight.duration;
      };
      if (flight.readyState) sync();
      else flight.addEventListener('loadedmetadata', sync, { once: true });
      void flight.play().catch(() => {});
    } else if (!wave) flight.pause();
  }
  cue(name: string, cooldown = 0) {
    const c = this.context;
    if (!this.settings.sfx || !c || this.voices >= 7) return;
    const now = performance.now();
    if (now - (this.played.get(name) ?? -Infinity) < cooldown) return;
    this.played.set(name, now);
    const count = this.counts.get(name) ?? 0;
    this.counts.set(name, count + 1);
    const key = name + '-' + (count % 2);
    let load = this.buffers.get(key);
    if (!load) {
      load = fetch('./nocturne/' + key + '.ogg')
        .then((r) => r.arrayBuffer())
        .then((data) => c.decodeAudioData(data))
        .catch(() => null);
      this.buffers.set(key, load);
    }
    const generation = this.generation;
    this.voices++;
    void load.then((buffer) => {
      if (
        !buffer ||
        generation !== this.generation ||
        !this.settings.sfx ||
        c.state !== 'running'
      ) {
        this.voices--;
        return;
      }
      const node = c.createBufferSource();
      node.buffer = buffer;
      node.connect(this.bus!);
      if (['first-leak', 'victory', 'loss', 'resonance'].includes(name)) {
        clearTimeout(this.duck);
        this.beds.forEach((bed) => (bed.volume = 0.3));
        this.duck = setTimeout(() => this.beds.forEach((bed) => (bed.volume = 0.65)), 540);
      }
      node.onended = () => {
        this.voices--;
        node.disconnect();
      };
      node.start();
    });
  }
  private clearBeds() {
    for (const a of this.beds) {
      a.pause();
      a.removeAttribute('src');
      a.load();
    }
    this.beds = [];
  }
  stop() {
    this.running = false;
    this.generation++;
    clearTimeout(this.duck);
    this.beds.forEach((bed) => (bed.volume = 0.65));
    this.beds.forEach((a) => a.pause());
    void this.context?.suspend().catch(() => {});
  }
  settle() {
    this.running = false;
    this.beds.forEach((a) => a.pause());
  }
  resume() {
    this.running = true;
    this.unlock();
    if (this.route) this.scene(this.route, this.wave);
  }
  dispose() {
    this.stop();
    this.clearBeds();
    void this.context?.close().catch(() => {});
  }
}
