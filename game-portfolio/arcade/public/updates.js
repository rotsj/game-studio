// Download updates in the background, but never replace a game that is being played.
export function monitorUpdates({ currentVersion, gameScope, onStatus }) {
  const registrations = new Set();
  let busy = false;
  let lastCheck = 0;
  let siteUpdate = false;
  let phase = 'checking';
  let disposed = false;

  function report() {
    if (disposed) return;
    onStatus({
      phase,
      siteUpdate,
      pendingGames: [...registrations].filter(
        (registration) => registration.active && registration.waiting,
      ).length,
      downloading: [...registrations].some(
        (registration) => registration.active && registration.installing,
      ),
    });
  }
  function watch(registration) {
    if (registrations.has(registration)) return;
    registrations.add(registration);
    const installing = () => {
      registration.installing?.addEventListener('statechange', report);
      report();
    };
    registration.addEventListener('updatefound', installing);
    installing();
  }
  async function check(manual = false) {
    if (disposed || busy || (!manual && document.visibilityState === 'hidden')) return;
    if (!manual && Date.now() - lastCheck < 60000) return;
    if (!navigator.onLine) {
      phase = 'offline';
      report();
      return;
    }
    busy = true;
    lastCheck = Date.now();
    phase = 'checking';
    report();
    try {
      if (currentVersion) {
        const response = await fetch('/site-build.json', {
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error('Version check unavailable');
        const latest = await response.json();
        if (typeof latest.version !== 'string' || !latest.version)
          throw new Error('Invalid version');
        siteUpdate = latest.version !== currentVersion;
      }
      if ('serviceWorker' in navigator) {
        for (const registration of await navigator.serviceWorker.getRegistrations()) {
          const url = new URL(registration.scope);
          if (
            url.origin === location.origin &&
            (gameScope ? url.href === gameScope : /^\/games\/[^/]+\/$/.test(url.pathname))
          )
            watch(registration);
        }
        await Promise.all([...registrations].map((registration) => registration.update()));
      }
      phase = 'checked';
    } catch {
      phase = navigator.onLine ? 'unavailable' : 'offline';
    } finally {
      busy = false;
      report();
    }
  }
  const automatic = () => void check();
  const reconnected = () => void check(true);
  const timer = setInterval(automatic, 5 * 60 * 1000);
  window.addEventListener('focus', automatic);
  window.addEventListener('online', reconnected);
  document.addEventListener('visibilitychange', automatic);
  if (gameScope && 'serviceWorker' in navigator) {
    void navigator.serviceWorker.ready.then((registration) => {
      if (disposed || registration.scope !== gameScope) return;
      watch(registration);
      void check(true);
    });
  }
  void check(true);
  return {
    check: () => check(true),
    dispose() {
      disposed = true;
      clearInterval(timer);
      window.removeEventListener('focus', automatic);
      window.removeEventListener('online', reconnected);
      document.removeEventListener('visibilitychange', automatic);
    },
  };
}
