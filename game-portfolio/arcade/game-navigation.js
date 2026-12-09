// This module is added only to the aggregate build, and cached with each game.
// Put the library link alongside a menu title, never over the playing surface.
import { monitorUpdates } from './arcade-updates.js';

const tools = document.createElement('div');
tools.className = 'small-worlds-menu-tools';
const link = document.createElement('a');
link.href = '../../';
link.className = 'small-worlds-library-link';
link.textContent = '← Arcade';
link.setAttribute('aria-label', 'Back to the Small Worlds game library');
const style = document.createElement('style');
style.textContent = `.small-worlds-library-link{display:inline-flex;align-items:center;min-height:44px;max-width:100%;margin:0 0 8px;padding:0 14px;border:1px solid currentColor;border-radius:999px;color:inherit;background:transparent;font:600 14px/1.3 system-ui,sans-serif;letter-spacing:normal;text-decoration:none;text-transform:none;touch-action:manipulation}.small-worlds-library-link[hidden]{display:none}.small-worlds-library-link:focus-visible{outline:3px solid currentColor;outline-offset:3px}`;
style.textContent += `.small-worlds-menu-tools{max-width:100%;padding-top:env(safe-area-inset-top,0px);text-align:left;font:400 14px/1.5 system-ui,sans-serif;letter-spacing:normal;text-transform:none}.small-worlds-menu-tools details{margin-bottom:8px}.small-worlds-menu-tools summary{display:list-item;cursor:pointer;min-height:44px;padding:10px 0;touch-action:manipulation}.small-worlds-menu-tools p{font:inherit;margin:4px 0 10px}.small-worlds-menu-tools button{min-height:44px;padding:8px 12px;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:6px;touch-action:manipulation}.small-worlds-menu-tools button:disabled{opacity:.6}`;
document.head.append(style);
const standaloneQuery =
  typeof window.matchMedia === 'function' ? window.matchMedia('(display-mode: standalone)') : null;
const syncStandalone = () => {
  const standalone = Boolean(standaloneQuery?.matches || window.navigator?.standalone === true);
  link.hidden = standalone;
};
syncStandalone();
standaloneQuery?.addEventListener?.('change', syncStandalone);
const details = document.createElement('details');
const summary = document.createElement('summary');
summary.textContent = 'Game updates';
const status = document.createElement('p');
status.setAttribute('role', 'status');
const check = document.createElement('button');
check.type = 'button';
check.textContent = 'Check for updates';
details.append(summary, status, check);
tools.append(link, details);
const updates = monitorUpdates({
  gameScope: new URL('./', import.meta.url).href,
  onStatus({ phase, pendingGames, downloading }) {
    check.disabled = phase === 'checking';
    summary.textContent = pendingGames ? 'Game update ready' : 'Game updates';
    if (pendingGames) {
      status.textContent =
        'An update is ready. Finish playing, close this game’s tab or Home Screen app, then reopen it from the arcade. Close any other windows for this game too. Your saved progress stays on this device.';
      details.open = true;
    } else if (downloading) status.textContent = 'Downloading an update. You can keep playing.';
    else if (phase === 'offline')
      status.textContent = 'You’re offline. We’ll check again when you reconnect.';
    else if (phase === 'unavailable')
      status.textContent = 'We couldn’t check just now. We’ll try again automatically.';
    else
      status.textContent =
        phase === 'checking'
          ? 'Checking for updates…'
          : 'You’re up to date. We check every five minutes and when you return. Updates wait until you finish playing.';
  },
});
check.addEventListener('click', () => void updates.check());
let queued = false;
function update() {
  queued = false;
  // Velvet Vault's menu uses a wordmark button and a kicker instead of an h1.
  const h1 = document.querySelector('h1');
  const title =
    (h1 && !h1.closest('.play-heading') ? h1 : null) ?? document.querySelector('.hero > .kicker');
  const anchor = title?.closest('.cover-art') ?? title;
  if (anchor && anchor.previousElementSibling !== tools) anchor.before(tools);
  else if (!anchor) tools.remove();
}
new MutationObserver(() => {
  if (!queued) {
    queued = true;
    requestAnimationFrame(update);
  }
}).observe(document.body, { childList: true, subtree: true });
update();
