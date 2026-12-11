import { expect, test } from '@playwright/test';
import { cases } from '../src/cases';

test('all twelve authored dossiers support evidence, partial conclusions, stage rewards and final closure', async ({ page }) => {
  // The full campaign drives over 200 real touch interactions across twelve dossiers.
  test.setTimeout(480000);
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  for (let i = 0; i < cases.length; i++) {
    const dossier = cases[i];
    await expect(page.locator('.case-heading h2')).toHaveText(dossier.title);
    if (i === 1) await expect(page.getByTestId('chain')).toContainText('×4');
    if (i >= 2) await expect(page.getByTestId('chain')).toContainText('×5');
    for (const clue of dossier.clues) await page.getByTestId(`record-${clue.id}`).tap();
    for (const id of dossier.relationships[0].records) await page.getByTestId(`record-${id}`).tap();
    await page.getByTestId('tab-compare').tap();
    await expect(page.locator('.relationship')).toHaveText(dossier.relationships[0].reading);
    for (const component of dossier.components) {
      await page.getByTestId(`component-${component.id}`).tap();
      await page.getByRole('button', { name: component.answer, exact: true }).tap();
    }
    if (i < cases.length - 1) {
      await expect(page.getByRole('dialog', { name: 'Dossier sealed' })).toBeVisible();
      await page.getByTestId('next-case').tap();
    }
  }
  await expect(page.getByRole('heading', { name: 'The archive breathes again.' })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ninth-seal-save')!).solved)).toBe(12);
});

test('a contradicted conclusion retains partial work and banked points after reload', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('new-game').tap();
  for (const clue of cases[0].clues) await page.getByTestId(`record-${clue.id}`).tap();
  await page.getByRole('button', { name: cases[0].components[0].answer, exact: true }).tap();
  await page.getByTestId('bank').tap();
  const second = cases[0].components[1];
  await page.getByRole('button', { name: second.choices.find(choice => choice !== second.answer)!, exact: true }).tap();
  await expect(page.locator('p.feedback[role="status"]')).toContainText('Not sustained');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ninth-seal-save')!));
  expect(saved.score).toBe(100);
  expect(saved.integrity).toBe(2);
  expect(saved.conclusions.c1).toBe(cases[0].components[0].answer);
  await page.reload();
  await page.getByTestId('continue').tap();
  await page.getByTestId('tab-seal').tap();
  await expect(page.getByText('AUTHOR / RECORDED')).toBeVisible();
  await expect(page.locator('.score')).toContainText('100 banked');
});
