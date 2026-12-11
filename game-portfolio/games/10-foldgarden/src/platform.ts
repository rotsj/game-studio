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
      'position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:8px;right:8px;z-index:9999;padding:10px 14px;background:#ebe2d0;color:#232621;font:13px system-ui,sans-serif;border:1px dashed rgba(35,38,33,0.35);border-radius:2px;box-shadow:0 3px 0 #d5cbb8;pointer-events:none';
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
  private effects?: GainNode;
  private bed?: GainNode;
  private track?: HTMLAudioElement;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private voices = new Set<AudioBufferSourceNode>();
  private epoch = 0;
  private variation = 0;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.effects = this.context.createGain();
        this.effects.gain.value = 0.7;
        this.effects.connect(this.context.destination);
        this.bed = this.context.createGain();
        this.bed.gain.value = 0.45;
        this.bed.connect(this.context.destination);
      }
      void this.context.resume().catch(() => {});
    } catch {
      /* The board also shows every audible event. */
    }
  }
  play(name: string, bus: 'music' | 'sfx' = 'sfx') {
    if (!this.settings[bus] || !this.context) return;
    const c = this.context,
      epoch = this.epoch;
    if (name === 'turn' || name === 'lift') name += '-' + (++this.variation % 2 ? 'a' : 'b');
    if (!this.buffers.has(name)) {
      this.buffers.set(
        name,
        fetch('./studio/audio/' + name + '.ogg')
          .then((r) => r.arrayBuffer())
          .then((b) => c.decodeAudioData(b))
          .catch((error) => {
            this.buffers.delete(name);
            throw error;
          }),
      );
    }
    void this.buffers
      .get(name)!
      .then((buffer) => {
        if (this.epoch !== epoch || !this.settings[bus] || c.state !== 'running') return;
        while (this.voices.size >= 6) {
          const voice = this.voices.values().next().value!;
          this.voices.delete(voice);
          voice.stop();
        }
        const source = c.createBufferSource();
        source.buffer = buffer;
        source.connect((bus === 'music' ? this.bed : this.effects)!);
        this.voices.add(source);
        source.onended = () => {
          this.voices.delete(source);
          source.disconnect();
        };
        if (bus === 'sfx' && this.bed) {
          const gain = this.bed.gain;
          gain.cancelScheduledValues(c.currentTime);
          gain.setTargetAtTime(0.26, c.currentTime, 0.015);
          gain.setTargetAtTime(0.45, c.currentTime + 0.17, 0.13);
        }
        source.start();
      })
      .catch(() => {});
  }
  resume(chapter: number) {
    this.unlock();
    if (!this.settings.music || !this.context) return;
    const url = new URL('./studio/audio/chapter-' + chapter + '.ogg', document.baseURI).href;
    if (this.track?.src !== url) {
      this.track?.pause();
      this.track = new Audio(url);
      this.track.loop = true;
      this.context.createMediaElementSource(this.track).connect(this.bed!);
    }
    void this.track.play().catch(() => {});
  }
  stop() {
    this.epoch++;
    this.track?.pause();
    for (const source of this.voices) source.stop();
    this.voices.clear();
    void this.context?.suspend().catch(() => {});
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
