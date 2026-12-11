// This file is owned by this application; no portfolio runtime dependency.
export type AudioSettings = {
  music: boolean;
  sfx: boolean;
  reducedMotion: boolean;
};
export const defaultAudio = (): AudioSettings => ({
  music: true,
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
function installWorker() {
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

// A cold all-assets install includes three complete scores. Let the case and its
// first interaction render before competing for that bandwidth. A quiet menu
// also installs offline, and established registrations check immediately.
export function registerPWA() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  if (navigator.serviceWorker.controller) {
    installWorker();
    return;
  }
  let scheduled = false;
  const install = () => {
    if (scheduled) return;
    scheduled = true;
    window.clearTimeout(deadline);
    document.removeEventListener('click', afterFirstDecision);
    installWorker();
  };
  const afterFirstDecision = (e: MouseEvent) => {
    if (
      (e.target as Element)?.closest(
        '.die,[data-action=cash],[data-action=reroll]',
      )
    ) {
      document.removeEventListener('click', afterFirstDecision);
      requestAnimationFrame(() => window.setTimeout(install, 500));
    }
  };
  const deadline = window.setTimeout(install, 5000);
  document.addEventListener('click', afterFirstDecision);
}
