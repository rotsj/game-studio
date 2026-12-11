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
type Cut = { start: number; duration: number };
export class Sound {
  settings = defaultAudio();
  private context?: AudioContext;
  private bank?: Promise<{ buffer: AudioBuffer; cuts: Record<string, Cut> }>;
  private voices = new Set<AudioBufferSourceNode>();
  private beds: HTMLAudioElement[] = [];
  private clock?: ReturnType<typeof setInterval>;
  private generation = 0;
  private actionNumber = 0;
  private unduck?: ReturnType<typeof setTimeout>;

  unlock() {
    try {
      this.context ??= new AudioContext();
      void this.context.resume().catch(() => {});
    } catch {
      /* The desk remains usable without an audio device. */
    }
  }

  private samples() {
    const context = this.context!;
    this.bank ??= Promise.all([
      fetch('./folio/desk-cues.m4a')
        .then((r) => r.arrayBuffer())
        .then((b) => context.decodeAudioData(b)),
      fetch('./folio/cue-map.json').then((r) => r.json() as Promise<Record<string, Cut>>),
    ])
      .then(([buffer, cuts]) => ({ buffer, cuts }))
      .catch((error) => {
        this.bank = undefined;
        throw error;
      });
    return this.bank;
  }

  cue(name: string, rate = 1, music = false) {
    if (!(music ? this.settings.music : this.settings.sfx)) return;
    this.unlock();
    const context = this.context;
    if (!context) return;
    const generation = this.generation;
    if (name === 'nib') name += this.actionNumber++ % 4;
    if (name === 'stamp') name += this.actionNumber++ % 2;

    void this.samples()
      .then(({ buffer, cuts }) => {
        const cut = cuts[name];
        if (!cut || generation !== this.generation || document.hidden) return;
        if (this.voices.size >= 5) this.voices.values().next().value?.stop();
        const source = context.createBufferSource(),
          gain = context.createGain();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        gain.gain.value = music ? 0.12 : 0.52;
        if (!music) {
          this.beds.forEach((b) => (b.volume = 0.2));
          clearTimeout(this.unduck);
          this.unduck = setTimeout(() => this.beds.forEach((b) => (b.volume = 0.38)), 300);
        }
        source.connect(gain).connect(context.destination);
        this.voices.add(source);
        source.onended = () => {
          source.disconnect();
          gain.disconnect();
          this.voices.delete(source);
        };
        source.start(0, cut.start, cut.duration);
      })
      .catch(() => {});
  }

  stop() {
    this.generation++;
    clearInterval(this.clock);
    clearTimeout(this.unduck);
    this.beds.forEach((b) => {
      b.pause();
      b.removeAttribute('src');
      b.load();
    });
    this.beds = [];
    this.voices.forEach((v) => v.stop());
    this.voices.clear();
  }

  resume(school: number, house: number) {
    this.stop();
    this.unlock();
    const loop = (file: string) => {
      const bed = new Audio('./folio/' + file + '.m4a');
      bed.loop = true;
      bed.volume = 0.38;
      this.beds.push(bed);
      void bed.play().catch(() => {});
    };
    if (this.settings.sfx) loop('room' + (house % 2));
    if (!this.settings.music) return;
    loop('ground');
    let bar = 0;
    const notes = [0, 7, 5, 3, 0, 3, 7, 2];
    this.clock = setInterval(() => {
      this.cue('colour' + school, 2 ** (notes[bar++ % notes.length] / 12), true);
    }, 4000);
  }
}
async function discardFailedEdition(
  registration: ServiceWorkerRegistration,
  worker: ServiceWorker,
) {
  // Preserve the active cache when a newer install fails. Discard only the version
  // advertised by the rejected script, including a partially populated first edition.
  const source = await (await fetch(worker.scriptURL, { cache: 'no-store' })).text();
  const candidate =
    /^const PREFIX="(small-worlds-23-vellum-oath-|vellum-oath-)", CACHE=PREFIX\+"([a-f0-9]+)"/.exec(
      source,
    );
  if (!candidate || registration.installing || registration.waiting) return;
  const [, prefix, version] = candidate;
  if (registration.active) {
    if (!navigator.serviceWorker.controller) return;
    const current = await (await fetch('./build-info.json')).json();
    if (!current.version || current.version === version) return;
  }
  await caches.delete(prefix + version);
}

let registering = false;
export function registerPWA() {
  if (registering || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  registering = true;
  void navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      const watch = () => {
        const worker = reg.installing;
        if (!worker) return;
        const changed = () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller)
            notice('An update is ready. Close all game windows to apply it safely.');
          if (worker.state === 'redundant') {
            void discardFailedEdition(reg, worker)
              .catch(() => {})
              .finally(() => {
                if (!reg.active) {
                  registering = false;
                  notice('Offline installation is incomplete. Reconnect to finish installing.');
                }
              });
          }
        };
        worker.addEventListener('statechange', changed);
        changed();
      };
      reg.addEventListener('updatefound', watch);
      watch();
    })
    .catch(() => {
      registering = false;
      notice('Offline installation is unavailable. Online play still works.');
    });
}
