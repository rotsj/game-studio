// This file is owned by this application; no portfolio runtime dependency.
export type AudioSettings = {
  music: boolean;
  sfx: boolean;
  reducedMotion: boolean;
  captions?: boolean;
  contrast?: boolean;
};
export const defaultAudio = (): AudioSettings => ({
  captions: true,
  contrast: false,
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
export class Sound {
  private context?: AudioContext;
  private ambience?: HTMLAudioElement;
  private chapter = -1;
  private loaded = new Map<string, Promise<AudioBuffer | undefined>>();
  private counters = new Map<string, number>();
  private voices = new Set<AudioBufferSourceNode>();
  private active = false;
  private session = 0;
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    } catch {
      /* Captions also identify each cue. */
    }
  }
  cue(kind: string, variants = 1, offset = 0, gain = 0.56) {
    if (!this.settings.sfx || !this.active || !this.context || this.voices.size >= 7) return;
    const variant = this.counters.get(kind) ?? 0;
    this.counters.set(kind, variant + 1);
    const id = kind + '-' + (offset + (variant % variants));
    const ctx = this.context,
      session = this.session;
    if (!this.loaded.has(id)) {
      this.loaded.set(
        id,
        fetch('./audio/' + id + '.ogg')
          .then((r) => {
            if (!r.ok) throw Error(r.statusText);
            return r.arrayBuffer();
          })
          .then((raw) => ctx.decodeAudioData(raw))
          .catch(() => {
            this.loaded.delete(id);
            return undefined;
          }),
      );
    }
    void this.loaded.get(id)!.then((buffer) => {
      if (!buffer || !this.active || this.session !== session || this.voices.size >= 7) return;
      const voice = ctx.createBufferSource(),
        level = ctx.createGain();
      level.gain.value = gain;
      voice.buffer = buffer;
      voice.connect(level).connect(ctx.destination);
      this.voices.add(voice);
      voice.onended = () => {
        this.voices.delete(voice);
        voice.disconnect();
        level.disconnect();
        if (this.ambience && this.voices.size === 0) this.ambience.volume = 0.28;
      };
      if (this.ambience) this.ambience.volume = 0.14;
      voice.start();
    });
  }
  quiet() {
    this.ambience?.pause();
  }
  stop() {
    this.active = false;
    this.session++;
    this.quiet();
    for (const voice of this.voices) {
      try {
        voice.stop();
      } catch {
        /* Already ended. */
      }
    }
    this.voices.clear();
    void this.context?.suspend().catch(() => {});
  }
  resume(trial: number) {
    this.active = true;
    this.unlock();
    const chapter = Math.floor((trial - 1) / 8);
    if (!this.settings.music) return;
    if (chapter !== this.chapter || !this.ambience) {
      this.quiet();
      this.chapter = chapter;
      this.ambience = new Audio('./audio/ridge-' + chapter + '.ogg');
      this.ambience.loop = true;
      this.ambience.volume = 0.28;
    }
    void this.ambience.play().catch(() => {});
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
