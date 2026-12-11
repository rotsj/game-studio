import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monitorUpdates } from '../public/updates.js';

const origin = 'https://arcade.test';
let cleanup: (() => void) | undefined;
let browser: EventTarget;
let documentState: EventTarget & { visibilityState: string };
let navigatorState: {
  onLine: boolean;
  serviceWorker: { getRegistrations: ReturnType<typeof vi.fn>; ready: Promise<unknown> };
};

function registration(scope: string, active = true) {
  return Object.assign(new EventTarget(), {
    scope: origin + scope,
    active: active ? {} : null,
    installing: null,
    waiting: null as null | { postMessage: ReturnType<typeof vi.fn> },
    update: vi.fn(async () => {}),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-02T12:00:00Z'));
  browser = new EventTarget();
  documentState = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  navigatorState = {
    onLine: true,
    serviceWorker: { getRegistrations: vi.fn(async () => []), ready: new Promise(() => {}) },
  };
  vi.stubGlobal('window', browser);
  vi.stubGlobal('document', documentState);
  vi.stubGlobal('navigator', navigatorState);
  vi.stubGlobal('location', { origin });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ version: 'v1' }))),
  );
});

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('automatic arcade updates', () => {
  it('only announces a waiting worker when it will replace an active game', async () => {
    const firstInstall = registration('/games/rookwake/', false);
    const installed = registration('/games/tideglass/');
    firstInstall.waiting = { postMessage: vi.fn() };
    navigatorState.serviceWorker.getRegistrations.mockResolvedValue([firstInstall, installed]);
    const onStatus = vi.fn();
    cleanup = monitorUpdates({ currentVersion: 'v1', onStatus }).dispose;
    await vi.advanceTimersByTimeAsync(0);
    expect(onStatus).not.toHaveBeenCalledWith(expect.objectContaining({ pendingGames: 1 }));
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ pendingGames: 0 }));

    installed.waiting = { postMessage: vi.fn() };
    installed.dispatchEvent(new Event('updatefound'));
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ pendingGames: 1 }));
  });

  it('compares the loaded page version and checks only installed arcade games', async () => {
    const game = registration('/games/tideglass/');
    const unrelated = registration('/another-app/');
    navigatorState.serviceWorker.getRegistrations.mockResolvedValue([game, unrelated]);
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ version: 'v2' })));
    const onStatus = vi.fn();
    cleanup = monitorUpdates({ currentVersion: 'v1', onStatus }).dispose;
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledWith(
      '/site-build.json',
      expect.objectContaining({ cache: 'no-store' }),
    );
    expect(game.update).toHaveBeenCalledTimes(1);
    expect(unrelated.update).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ phase: 'checked', siteUpdate: true }),
    );
    game.waiting = { postMessage: vi.fn() };
    game.dispatchEvent(new Event('updatefound'));
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ pendingGames: 1 }));
    expect(game.waiting.postMessage).not.toHaveBeenCalled();
  });

  it('checks at five-minute intervals, on return, and immediately after reconnecting', async () => {
    const onStatus = vi.fn();
    const monitor = monitorUpdates({ currentVersion: 'v1', onStatus });
    cleanup = monitor.dispose;
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(300000);
    expect(fetch).toHaveBeenCalledTimes(2);
    documentState.visibilityState = 'hidden';
    await vi.advanceTimersByTimeAsync(300000);
    expect(fetch).toHaveBeenCalledTimes(2);
    documentState.visibilityState = 'visible';
    documentState.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(3);
    browser.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(3); // focus + visibility are one return
    navigatorState.onLine = false;
    await monitor.check();
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ phase: 'offline' }));
    navigatorState.onLine = true;
    browser.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('checks the current game without refreshing other games or losing a waiting update', async () => {
    const current = registration('/games/dreadkeep/');
    const other = registration('/games/mothline/');
    current.waiting = { postMessage: vi.fn() };
    navigatorState.serviceWorker.getRegistrations.mockResolvedValue([current, other]);
    const onStatus = vi.fn();
    const monitor = monitorUpdates({ gameScope: current.scope, onStatus });
    cleanup = monitor.dispose;
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).not.toHaveBeenCalled();
    expect(current.update).toHaveBeenCalledTimes(1);
    expect(other.update).not.toHaveBeenCalled();
    current.update.mockRejectedValue(new Error('Network failed'));
    await monitor.check();
    expect(onStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({ phase: 'unavailable', pendingGames: 1 }),
    );
    expect(current.waiting.postMessage).not.toHaveBeenCalled();
  });
});
