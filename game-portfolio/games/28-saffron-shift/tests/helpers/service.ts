import type { Page } from '@playwright/test';
import { act, create, legalActions, type Station, type State } from '../../src/rules';
import { fresh } from '../../src/session';
const stations: Station[] = ['grill', 'oven', 'pot'];
export const saveWith = (g: State) => ({
  ...fresh(),
  unlocked: 47,
  active: {
    game: g,
    mode: 'career',
    day: '2026-11-30',
    index: 0,
    total: 0,
    chain: 0,
    credited: false,
  },
});
export async function openKitchen(p: Page, g: State) {
  await restore(p, { 'saffron-shift-save': JSON.stringify(saveWith(g)) });
  await p.locator('[data-a=continue]').click();
}
export async function restore(p: Page, entries: Record<string, string>) {
  await p.goto('/');
  await p.evaluate(
    (value) => sessionStorage.setItem('service-fixture', JSON.stringify(value)),
    entries,
  );
  await p.addInitScript(() => {
    const pending = sessionStorage.getItem('service-fixture');
    if (!pending) return;
    localStorage.removeItem('saffron-shift-kernel-v1');
    for (const [k, v] of Object.entries(JSON.parse(pending))) localStorage.setItem(k, v as string);
    sessionStorage.removeItem('service-fixture');
  });
  await p.reload();
}
export function rush() {
  for (let seed = 1; seed <= 500; seed++) {
    let g = create(48, seed);
    for (let i = 0; i < 8; i++) g = act(g, { type: 'wait' });
    for (let i = 0; i < 3; i++) {
      const valid = legalActions(g).filter((a) => a.type === 'start');
      if (!valid.length) break;
      g = act(g, valid[0]);
    }
    if (!stations.every((st) => g.jobs[st])) continue;
    while (g.status === 'playing' && stations.every((st) => g.jobs[st])) {
      const vip = g.orders
        .filter((o) => o.vip && o.state === 'ready')
        .sort((a, b) => a.deadline - b.deadline)[0];
      const blocked =
        vip &&
        g.orders.find((o) => o.id !== vip.id && o.state === 'ready' && o.deadline > vip.deadline);
      if (blocked && vip.station && blocked.station) return { g, vip, blocked };
      g = act(g, { type: 'wait' });
    }
  }
  throw Error('No reachable priority service');
}
