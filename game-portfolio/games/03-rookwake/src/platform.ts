// This file is owned by this application; no portfolio runtime dependency.
export type AudioSettings = { music: boolean; sfx: boolean; reducedMotion: boolean };
export const defaultAudio = (): AudioSettings => ({
  music: false,
  sfx: true,
  reducedMotion:
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
});
export function notice(message: string) {
  if (typeof document === 'undefined') return;
  let n = document.getElementById('platform-notice');
  if (!n) {
    n = document.createElement('aside');
    n.id = 'platform-notice';
    n.setAttribute('role', 'status');
    n.style.cssText =
      'position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:8px;right:8px;z-index:9999;padding:10px;background:#182329;color:#fff;font:14px system-ui;border:1px solid #eee;pointer-events:none';
    document.body.append(n);
  }
  n.textContent = message;
  setTimeout(() => n?.remove(), 6500);
}
export function readStored<T>(
  key: string,
  fallback: () => T,
  valid: (value: unknown) => value is T,
  migrate?: (value: unknown) => unknown,
): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    const parsed: unknown = JSON.parse(raw);
    const value = migrate ? migrate(parsed) : parsed;
    if (valid(value)) return value;
    notice('This save could not be read. A fresh journey is ready.');
  } catch {
    notice('Save storage is unavailable. You can still play this session.');
  }
  return fallback();
}
export function writeStored(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    notice('Progress could not be saved. Keep this game open to continue.');
    return false;
  }
}
export class Sound {
  private context?: AudioContext;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Set<string>();
  private voices = new Set<AudioBufferSourceNode>();
  private beds = new Map<string, { request: AbortController; source?: AudioBufferSourceNode }>();
  private decoder?: OfflineAudioContext;
  private musicBus?: GainNode;
  private drone?: OscillatorNode;
  private weather = 'calm';
  private danger = false;
  private running = false;
  constructor(public settings: AudioSettings) {}
  private warm(name: string) {
    const c = this.context;
    if (!c?.decodeAudioData || this.buffers.has(name) || this.loading.has(name)) return;
    this.loading.add(name);
    void fetch(`./audio/${name}.ogg`)
      .then((r) => {
        if (!r.ok) throw Error(r.statusText);
        return r.arrayBuffer();
      })
      .then((data) => c.decodeAudioData(data))
      .then((buffer) => this.buffers.set(name, buffer))
      .catch(() => {})
      .finally(() => this.loading.delete(name));
  }
  private oneShot(name: string, level = 0.78, delay = 0): boolean {
    const c = this.context,
      buffer = this.buffers.get(name);
    if (!this.settings.sfx || !c || c.state !== 'running' || !buffer) return false;
    const source = c.createBufferSource(),
      gain = c.createGain();
    if (this.voices.size >= 7) {
      const oldest = this.voices.values().next().value!;
      this.voices.delete(oldest);
      oldest.stop();
    }
    source.buffer = buffer;
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(c.destination);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    source.start(c.currentTime + delay);
    if (this.musicBus) {
      const gain = this.musicBus.gain;
      gain.cancelScheduledValues(c.currentTime);
      gain.setTargetAtTime(0.27, c.currentTime, 0.015);
      gain.setTargetAtTime(0.53, c.currentTime + 0.32, 0.065);
    }
    return true;
  }
  cue(name: string, pitch: number, level = 0.78, delay = 0) {
    if (!this.settings.sfx) return;
    this.warm(name);
    if (!this.oneShot(name, level, delay)) this.tone(pitch, 0.12, 0.035 * level, delay);
  }
  setSea(modifier: string, lastHull: boolean) {
    const next =
      modifier === 'crosswind' ? 'storm' : modifier === 'rolling-squall' ? 'rough' : 'calm';
    if (next !== this.weather) this.stopBeds();
    this.weather = next;
    this.danger = lastHull;
    if (this.running) this.start();
  }
  unlock() {
    try {
      const LegacyContext = (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
      this.context ??= new (window.AudioContext ?? LegacyContext)();
      void this.context.resume().catch(() => {});
      if (this.settings.sfx)
        [
          'route',
          'wait',
          'tide',
          'arrival',
          'watch-clear',
          'ward-spent',
          'ward-earned',
          'medal',
          'unlock',
          'hull-loss',
          ...[1, 2, 3].flatMap((i) => [`oar-${i}`, `lantern-${i}`, `strike-${i}`]),
        ].forEach((cue) => this.warm(cue));
    } catch {
      /* Visual feedback remains available. */
    }
  }
  tone(frequency = 440, duration = 0.12, volume = 0.07, delay = 0) {
    if (!this.settings.sfx || !this.context || this.context.state !== 'running') return;
    const c = this.context;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = frequency;
    const at = c.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  /** A brass bell rising one semitone for each lantern in the active chain. */
  combo(step: number) {
    const safeStep = Math.max(1, Math.min(8, Math.floor(step)));
    const frequency = 440 * 2 ** ((safeStep - 1) / 12);
    if (this.oneShot(`lantern-${Math.min(3, safeStep)}`)) return;
    this.tone(frequency, 0.16, 0.075);
    this.tone(frequency * 2, 0.075, 0.022);
  }
  tap() {
    this.cue('route', 174.61, 0.62);
  }
  // A full scoped fetch also works with offline workers that serve cached Ogg files as HTTP 200.
  // Decode just the current weather and score at 24 kHz. All Foley retains its native rate.
  private async startBed(name: string, c: AudioContext, bus: GainNode) {
    if (this.beds.has(name)) return;
    const bed: { request: AbortController; source?: AudioBufferSourceNode } = {
      request: new AbortController(),
    };
    this.beds.set(name, bed);
    try {
      const response = await fetch(`./audio/${name}.ogg`, { signal: bed.request.signal });
      if (!response.ok) throw Error(response.statusText);
      const data = await response.arrayBuffer();
      if (bed.request.signal.aborted) return;
      this.decoder ??= new OfflineAudioContext(1, 1, 24000);
      const buffer = await this.decoder.decodeAudioData(data);
      if (bed.request.signal.aborted) return;
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(bus);
      source.start();
      bed.source = source;
    } catch {
      if (this.beds.get(name) === bed) this.beds.delete(name);
    }
  }
  start() {
    this.running = true;
    const c = this.context;
    if (!this.settings.music || !c || typeof OfflineAudioContext === 'undefined') return;
    if (!this.musicBus) {
      this.musicBus = c.createGain();
      this.musicBus.gain.value = 0.53;
      this.musicBus.connect(c.destination);
    }
    void this.startBed(this.weather, c, this.musicBus);
    void this.startBed('watch-song', c, this.musicBus);
    if (!this.danger && this.drone) {
      this.drone.stop();
      this.drone = undefined;
    }
    if (this.danger && !this.drone && this.context) {
      const c = this.context,
        low = c.createOscillator(),
        gain = c.createGain();
      low.frequency.value = 73.42;
      gain.gain.value = 0.018;
      low.connect(gain);
      gain.connect(c.destination);
      low.start();
      low.onended = () => {
        low.disconnect();
        gain.disconnect();
      };
      this.drone = low;
    }
  }
  private stopBeds() {
    for (const bed of this.beds.values()) {
      bed.request.abort();
      bed.source?.stop();
      bed.source?.disconnect();
    }
    this.beds.clear();
    this.musicBus?.disconnect();
    this.musicBus = undefined;
    this.decoder = undefined;
    this.drone?.stop();
    this.drone = undefined;
  }
  stopMusic() {
    this.running = false;
    this.stopBeds();
  }
  stop() {
    this.stopMusic();
    this.voices.forEach((source) => source.stop());
    void this.context?.suspend().catch(() => {});
  }
  resume() {
    this.unlock();
    this.start();
  }
  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
}
export function registerPWA() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  void navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      let observed: ServiceWorker | null = null;
      const observe = () => {
        const worker = reg.installing;
        if (!worker || observed === worker) return;
        observed = worker;
        const report = () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller)
            notice('An update is ready. Close all game windows to apply it safely.');
          if (worker.state === 'redundant' && reg.active !== worker)
            notice(
              reg.active
                ? 'Update incomplete. Your installed chart is still available.'
                : 'Offline download incomplete. Reopen online to finish installing the chart.',
            );
          if (['redundant', 'activated'].includes(worker.state))
            worker.removeEventListener('statechange', report);
        };
        worker.addEventListener('statechange', report);
        report();
      };
      reg.addEventListener('updatefound', observe);
      observe();
    })
    .catch(() => notice('Offline installation is unavailable. Online play still works.'));
}
