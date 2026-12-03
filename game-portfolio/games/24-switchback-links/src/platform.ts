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
export class Sound {
  private context?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private note = 0;
  private active = false;
  constructor(
    public settings: AudioSettings,
    private notes = [130.81, 164.81, 196, 261.63],
    private wave: OscillatorType = 'sine',
  ) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {
      /* Visual feedback remains available. */
    }
  }
  tone(frequency = 440, duration = 0.12, volume = 0.07, music = false) {
    if (
      !(music ? this.settings.music : this.settings.sfx) ||
      !this.context ||
      this.context.state !== 'running'
    )
      return;
    const c = this.context;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = this.wave;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, c.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  comboTone(step = 0, duration = 0.14, volume = 0.08) {
    const freq = 440 * Math.pow(2, Math.max(0, Math.min(12, step)) / 12);
    this.tone(freq, duration, volume, false);
  }
  strike(power = 0.5) {
    this.tone(175 + power * 110, 0.075, 0.085, false);
  }
  bank() {
    this.tone(360, 0.06, 0.055, false);
  }
  splash() {
    this.tone(110, 0.18, 0.075, false);
  }
  cup(streak = 0) {
    this.comboTone(streak, 0.14, 0.08);
    setTimeout(() => this.comboTone(streak + 4, 0.18, 0.07), 85);
    setTimeout(() => this.comboTone(streak + 7, 0.26, 0.065), 175);
  }
  bust() {
    this.tone(140, 0.16, 0.07, false);
    setTimeout(() => this.tone(105, 0.24, 0.065, false), 110);
  }
  click() {
    this.tone(520, 0.035, 0.035, false);
  }
  start() {
    this.active = true;
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.active) this.tone(this.notes[this.note++ % this.notes.length], 0.8, 0.025, true);
    }, 900);
  }
  stop() {
    this.active = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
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
  void navigator.serviceWorker.register('./sw.js', { scope: './' })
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
