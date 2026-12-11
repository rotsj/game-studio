// This file is owned by this application; no portfolio runtime dependency.
export type AudioSettings = { music: boolean; sfx: boolean; reducedMotion: boolean };
export const defaultAudio = (): AudioSettings => ({
  music: true,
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
const effects = [
  'launch',
  'pressure',
  'centre',
  'edge',
  'surge-start',
  'surge-loop',
  'surge-end',
  'scrape',
  'impact',
  'qualify',
  'finish',
  'failure',
] as const;
type Cue = (typeof effects)[number];
const layers = ['calm', 'charge', 'sprint'] as const;
export class Sound {
  private context?: AudioContext;
  private samples = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer>>();
  private music: AudioBufferSourceNode[] = [];
  private gains: GainNode[] = [];
  private voices = new Set<AudioBufferSourceNode>();
  private jet?: AudioBufferSourceNode;
  private arrangement = 1;
  private epoch = 0;
  private active = false;
  private mix = [0.68, 0, 0];
  private pressureAt = -Infinity;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {
      /* The HUD also reports each event. */
    }
  }
  private load(id: string) {
    const cached = this.samples.get(id);
    if (cached) return Promise.resolve(cached);
    let load = this.loading.get(id);
    if (!load) {
      load = fetch('./audio/' + id + '.ogg')
        .then((r) => {
          if (!r.ok) throw Error('Missing audio');
          return r.arrayBuffer();
        })
        .then((b) => this.context!.decodeAudioData(b))
        .then((buffer) => {
          if (!id.startsWith('reach-') || id.startsWith('reach-' + this.arrangement + '-'))
            this.samples.set(id, buffer);
          return buffer;
        })
        .finally(() => this.loading.delete(id));
      this.loading.set(id, load);
    }
    return load;
  }
  prepare(course: number) {
    this.arrangement = (course % 4) + 1;
    this.samples.forEach((_, key) => {
      if (key.startsWith('reach-') && !key.startsWith('reach-' + this.arrangement + '-'))
        this.samples.delete(key);
    });
    if (!this.context) return;
    if (this.settings.sfx) for (const id of effects) void this.load(id).catch(() => {});
    if (this.settings.music)
      for (const id of layers)
        void this.load('reach-' + this.arrangement + '-' + id).catch(() => {});
  }
  tone(frequency: number, duration: number, volume: number) {
    const c = this.context;
    if (!c || !this.settings.sfx) return;
    const oscillator = c.createOscillator(),
      gain = c.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, c.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(c.destination);
    oscillator.start();
    oscillator.stop(c.currentTime + duration + 0.01);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }
  cue(id: Cue, pitch = 1) {
    const c = this.context;
    if (!c || !this.settings.sfx) return;
    if (id === 'pressure' && c.currentTime - this.pressureAt < 0.17) return;
    if (id === 'pressure') this.pressureAt = c.currentTime;
    const epoch = this.epoch,
      requested = c.currentTime;
    void this.load(id)
      .then((buffer) => {
        if (this.epoch !== epoch || !this.settings.sfx || c.currentTime - requested > 0.4) return;
        if (this.voices.size >= 8) this.voices.values().next().value?.stop();
        const src = c.createBufferSource(),
          gain = c.createGain();
        src.buffer = buffer;
        src.playbackRate.value = pitch;
        gain.gain.value = id === 'pressure' ? 0.32 : 0.65;
        src.connect(gain);
        gain.connect(c.destination);
        this.voices.add(src);
        if (id === 'surge-loop') {
          this.jet?.stop();
          src.loop = true;
          this.jet = src;
        }
        src.onended = () => {
          this.voices.delete(src);
          src.disconnect();
          gain.disconnect();
        };
        src.start();
        if (id !== 'pressure' && id !== 'surge-loop') {
          this.gains.forEach((g, i) => {
            g.gain.cancelScheduledValues(c.currentTime);
            g.gain.setValueAtTime(this.mix[i] * 0.54, c.currentTime);
            g.gain.setTargetAtTime(this.mix[i], c.currentTime + 0.08, 0.09);
          });
        }
      })
      .catch(() => {});
  }
  endSurge() {
    this.jet?.stop();
    this.jet = undefined;
    this.cue('surge-end');
  }
  level(charge: number, sprint: boolean) {
    const mix = [0.68, Math.min(0.7, charge / 65), sprint ? 0.62 : 0];
    if (mix.every((value, i) => Math.abs(value - this.mix[i]) < 0.025)) return;
    this.mix = mix;
    this.gains.forEach((g, i) => g.gain.setTargetAtTime(mix[i], this.context!.currentTime, 0.16));
  }
  resume() {
    this.unlock();
    this.active = true;
    const c = this.context;
    if (!c || !this.settings.music) return;
    const epoch = ++this.epoch;
    void Promise.all(layers.map((id) => this.load('reach-' + this.arrangement + '-' + id)))
      .then((buffers) => {
        if (epoch !== this.epoch || !this.active || !this.settings.music) return;
        const start = c.currentTime + 0.02;
        buffers.forEach((buffer, i) => {
          const src = c.createBufferSource(),
            gain = c.createGain();
          src.buffer = buffer;
          src.loop = true;
          src.loopStart = 0;
          src.loopEnd = 80;
          gain.gain.value = this.mix[i];
          src.connect(gain);
          gain.connect(c.destination);
          src.start(start);
          this.music.push(src);
          this.gains.push(gain);
        });
      })
      .catch(() => {});
  }
  stop(suspend = true) {
    this.epoch++;
    this.active = false;
    this.music.forEach((s) => {
      s.stop();
      s.disconnect();
    });
    this.gains.forEach((g) => g.disconnect());
    this.music = [];
    this.gains = [];
    this.mix = [0.68, 0, 0];
    this.voices.forEach((s) => s.stop());
    this.jet = undefined;
    if (suspend) void this.context?.suspend().catch(() => {});
  }
  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
}
export function registerPWA() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const scope = new URL('./', document.baseURI).href;
  void navigator.serviceWorker
    .getRegistration(scope)
    .then((existing) => {
      if (existing?.scope === scope && (existing.active || existing.installing || existing.waiting))
        return existing;
      return navigator.serviceWorker.register('./sw.js', { scope });
    })
    .then((reg) => {
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller)
            notice('An update is ready. Close all game windows to apply it safely.');
        });
      });
    })
    .catch(() => notice('Offline installation is unavailable. Online play still works.'));
}
