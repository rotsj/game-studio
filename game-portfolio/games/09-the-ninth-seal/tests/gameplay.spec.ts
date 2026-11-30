import { expect, test } from '@playwright/test';
import { cases } from '../src/cases';

test('twelve authored dossiers support partial and complete conclusions', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('tutorial-start').click();
  for (let i = 0; i < cases.length; i++) {
    const dossier = cases[i];
    for (const clue of dossier.clues)
      await page.getByRole('button', { name: new RegExp(`^${clue.title}`) }).click();
    const relationship = dossier.relationships[0].records.map((id) =>
      dossier.clues.find((clue) => clue.id === id)!,
    );
    for (const clue of relationship)
      await page.getByRole('button', { name: new RegExp(`^${clue.title}`) }).click();
    if (i === 0 || i === 5 || i === 11)
      await page.screenshot({
        path: `evidence/${info.project.name}-${i + 1}-dossier.png`,
        fullPage: true,
      });
    for (const component of dossier.components)
      await page.getByRole('button', { name: component.answer, exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'The archive breathes again.' })).toBeVisible();
  await page.screenshot({ path: `evidence/${info.project.name}-victory.png`, fullPage: true });
});

test('a false component conclusion gives an authored contradiction while retaining a partial conclusion', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByTestId('new-game').click();
  await page.getByTestId('tutorial-start').click();
  for (const clue of cases[0].clues)
    await page.getByRole('button', { name: new RegExp(`^${clue.title}`) }).click();
  await page.getByRole('button', { name: cases[0].components[0].answer, exact: true }).click();
  await page
    .getByRole('button', {
      name: cases[0].components[1].choices.find(
        (choice) => choice !== cases[0].components[1].answer,
      )!,
      exact: true,
    })
    .click();
  await expect(page.getByRole('status')).toContainText('Not sustained');
  await expect(page.getByText('AUTHOR / RECORDED')).toBeVisible();
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByText('AUTHOR / RECORDED')).toBeVisible();
});
