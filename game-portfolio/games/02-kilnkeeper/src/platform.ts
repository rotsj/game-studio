import { StudioSound, type StudioCue } from './bench/StudioSound';
// This file is owned by this application; no portfolio runtime dependency.
export type AudioSettings = {
  music: boolean;
  sfx: boolean;
  reducedMotion: boolean;
};
export const defaultAudio = (): AudioSettings => ({
  music: false,
  sfx: true,
  reducedMotion:
    typeof matchMedia !== 'undefined' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches,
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
  private roomTimer?: ReturnType<typeof setInterval>;
  private roomNote = 0;
  private studio?: StudioSound;
  private chapter = 0;
  private selected = false;
  private active = false;
  room(stage: number, selected: boolean, active: boolean) {
    this.chapter = Math.floor(stage / 4);
    this.selected = selected;
    this.active = active;
    this.refresh();
  }
  refresh() {
    if (!this.settings.sfx) this.studio?.silenceEffects();
    this.studio?.room(
      this.chapter,
      this.selected,
      this.active && this.settings.music,
    );
  }
  constructor(
    public settings: AudioSettings,
    private wave: OscillatorType = 'sine',
  ) {}
  unlock() {
    if (!this.settings.sfx && !this.settings.music) return;
    try {
      this.context ??= new AudioContext();
      if (!this.studio && typeof this.context.createBufferSource === 'function')
        this.studio = new StudioSound(this.context);
      if (this.context.state !== 'running' && this.context.state !== 'closed')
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
  /** One semitone per perfect firing keeps a chain audible without becoming music. */
  cue(kind: StudioCue, chain = 1, delay = 0) {
    if (!this.settings.sfx || !this.context || this.context.state !== 'running')
      return;
    if (this.studio) {
      void this.studio.cue(kind, chain, delay);
      return;
    }
    const base =
      kind === 'select'
        ? 176
        : kind === 'stoke' || kind === 'vent'
          ? 196
          : kind === 'crack'
            ? 116
            : kind === 'win'
              ? 330
              : 220;
    const frequency =
      kind === 'fire' || kind === 'win' ? comboFrequency(base, chain) : base;
    this.tone(
      frequency,
      kind === 'win' ? 0.22 : 0.11,
      kind === 'crack' ? 0.045 : 0.055,
    );
    if (kind === 'fire' || kind === 'win')
      this.tone(frequency * 2, 0.07, 0.018);
  }
  /** Sparse room tones are explicitly opt-in and never compete with the firing cues. */
  start() {
    this.unlock();
    if (this.studio) {
      this.refresh();
      return;
    }
    if (!this.settings.music || this.roomTimer) return;
    const notes = [146.83, 174.61, 220, 261.63];
    this.roomTimer = setInterval(() => {
      this.tone(notes[this.roomNote++ % notes.length], 0.58, 0.016, true);
    }, 5600);
  }
  stop() {
    this.studio?.stop();
    if (this.roomTimer) clearInterval(this.roomTimer);
    this.roomTimer = undefined;
    void this.context?.suspend().catch(() => {});
  }
  resume() {
    this.start();
  }
  dispose() {
    this.stop();
    void this.context?.close().catch(() => {});
  }
}
export const comboFrequency = (base: number, chain = 1) =>
  base * 2 ** ((Math.max(1, chain) - 1) / 12);
export function registerPWA() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  void navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (
            worker.state === 'installed' &&
            navigator.serviceWorker.controller
          )
            notice(
              'An update is ready. Close all game windows to apply it safely.',
            );
        });
      });
    })
    .catch(() =>
      notice('Offline installation is unavailable. Online play still works.'),
    );
}
