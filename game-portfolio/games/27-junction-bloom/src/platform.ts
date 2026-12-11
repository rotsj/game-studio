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
      'position:fixed;bottom:max(12px,env(safe-area-inset-bottom));left:12px;right:12px;z-index:100;padding:12px;background:#121212;color:#fafaf7;font:600 14px Arial,sans-serif;border:2px solid #0066cc;pointer-events:none';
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
const cues = [
  'latch',
  'spindle',
  'wait',
  'warning',
  'freight',
  'loading',
  'bell',
  'punch',
  'dispatch',
  'failure',
  'roll',
  'detour',
  'cadence',
] as const;
type Cue = (typeof cues)[number];
export class Sound {
  private context?: AudioContext;
  private bank?: Promise<AudioBuffer>;
  private voices = new Set<AudioBufferSourceNode>();
  private loops = new Map<string, HTMLAudioElement>();
  constructor(public settings: AudioSettings) {}
  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== 'running') void this.context.resume().catch(() => {});
      if (this.settings.sfx && !this.bank) {
        const context = this.context;
        this.bank = fetch('./sound/mechanisms.m4a').then(async (response) => {
          if (!response.ok) throw Error('Unavailable cue bank');
          return context.decodeAudioData(await response.arrayBuffer());
        });
        void this.bank.catch(() => {
          this.bank = undefined;
        });
      }
    } catch {
      /* Text and pictograms also convey each rail event. */
    }
  }
  cue(which: Cue) {
    const ctx = this.context;
    if (!ctx || !this.settings.sfx || !this.bank) return;
    const time = performance.now();
    void this.bank
      .then((buffer) => {
        if (performance.now() - time > 400 || !this.settings.sfx || ctx.state !== 'running') return;
        if (this.voices.size >= 5) {
          const oldest = this.voices.values().next().value!;
          this.voices.delete(oldest);
          oldest.stop();
        }
        const node = ctx.createBufferSource(),
          gain = ctx.createGain();
        node.buffer = buffer;
        gain.gain.value = 0.72;
        node.connect(gain);
        gain.connect(ctx.destination);
        this.voices.add(node);
        node.onended = () => {
          this.voices.delete(node);
          node.disconnect();
          gain.disconnect();
        };
        node.start(0, cues.indexOf(which) * 1.5, 1.36);
      })
      .catch(() => {});
  }
  tone(frequency = 440, duration = 0.12, volume = 0.07) {
    const ctx = this.context;
    if (!ctx || !this.settings.sfx || ctx.state !== 'running') return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  combo(step: number) {
    this.tone(
      293.66 * 2 ** (Math.max(0, Math.floor(Number.isFinite(step) ? step : 0)) / 12),
      0.14,
      0.065,
    );
  }
  resume(stage: number) {
    this.unlock();
    const variant = Math.floor(stage / 8) % 2;
    const wanted = [
      ...(this.settings.music ? ['line-' + variant] : []),
      ...(this.settings.sfx ? ['platform-' + variant] : []),
    ];
    for (const [key, track] of this.loops)
      if (!wanted.includes(key)) {
        track.pause();
        track.removeAttribute('src');
        track.load();
        this.loops.delete(key);
      }
    for (const key of wanted) {
      if (this.loops.has(key)) continue;
      const track = new Audio('./sound/' + key + '.m4a');
      track.loop = true;
      track.volume = key.startsWith('line') ? 0.56 : 0.45;
      this.loops.set(key, track);
      void track.play().catch(() => {
        if (this.loops.get(key) === track) this.loops.delete(key);
      });
    }
  }
  stop() {
    for (const track of this.loops.values()) {
      track.pause();
      track.removeAttribute('src');
      track.load();
    }
    this.loops.clear();
  }
  silence() {
    this.stop();
    for (const node of this.voices) node.stop();
    void this.context?.suspend().catch(() => {});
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
