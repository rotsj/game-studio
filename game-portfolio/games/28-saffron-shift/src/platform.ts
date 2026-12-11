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
export function registerPWA() {
  let started = false;
  const install = () => {
    if (started || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
    started = true;
    void navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) =>
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller)
              notice('An update is ready. Close all game windows to apply it safely.');
            if (worker.state === 'redundant' && !navigator.serviceWorker.controller)
              notice('Offline installation was interrupted. Reopen online to try again.');
          });
        }),
      )
      .catch(() => notice('Offline installation is unavailable. Online play still works.'));
  };
  // The score collection installs after the first beat, or while the cover rests.
  if (navigator.serviceWorker?.controller) install();
  else setTimeout(install, 6000);
  let queued = false;
  return () => {
    if (queued || started) return;
    queued = true;
    // Leave the first committed frame and its audio cue clear of the complete score install.
    requestAnimationFrame(() => setTimeout(install, 750));
  };
}
