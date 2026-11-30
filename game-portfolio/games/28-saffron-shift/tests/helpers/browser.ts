import { expect, type Page } from '@playwright/test';
import type { Save } from '../../src/session';
import type { State, Action } from '../../src/rules';
import { chooseAction } from './policy';
export type Snap = {
  view: string;
  paused: boolean;
  selected: number;
  save: Save;
  practice?: State;
};
export const snap = (p: Page) =>
  p.evaluate(() => (window as unknown as { __saffron: { state: () => Snap } }).__saffron.state());
export const game = async (p: Page) => {
  const s = await snap(p);
  return s.view === 'lesson' ? s.practice! : s.save.active!.game;
};
export async function input(p: Page, a: Action) {
  if (a.type === 'start') {
    await p.locator(`[data-order="${a.order}"]`).tap();
    const g = await game(p);
    const recipe = g.orders.find((o) => o.id === a.order)!.recipe;
    const stations = ['grill', 'oven', 'pot'];
    await p.locator(`[data-kitchen=${stations[Math.floor(recipe / 4)]}]`).tap();
  } else if (a.type === 'serve') await p.locator(`[data-kitchen=${a.station}]`).tap();
  else if (a.type === 'clean') await p.locator(`[data-clean=${a.station}]`).tap();
  else await p.locator('[data-a=wait]').tap();
}
export async function turn(p: Page) {
  await input(p, chooseAction(await game(p)));
}
export async function start(p: Page) {
  await p.goto('/');
  await p.locator('[data-a=new]').tap();
  for (let i = 0; i < 20 && (await game(p)).served < 1; i++) await turn(p);
  await p.locator('[data-a=graduate]').tap();
  expect((await game(p)).shift).toBe(1);
}
export async function finish(p: Page) {
  for (let i = 0; i < 100 && (await game(p)).status === 'playing'; i++) await turn(p);
  expect((await game(p)).status).toBe('won');
}
