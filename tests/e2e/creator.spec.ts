import { readFile, rename } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { confirmImport, exportForm } from './parcours';

test('isole l’exemple Creator et exporte séparément le schéma traduit et le thème', async ({ page }, info) => {
  const demo = 'formesquisse-builder/';
  const fixture = async (name: string) => JSON.parse(await readFile(`docs/exemples/${name}.json`, 'utf8'));
  const expected = await fixture('portabilite-creator');
  const theme = await fixture('portabilite-creator-theme');
  await page.goto(demo);
  await confirmImport(page, 'docs/exemples/demande-de-devis.json');
  const draft = (await exportForm(page, info)).definition;
  await page.getByRole('link', { name: 'Essayer l’exemple Creator' }).click();
  await page.getByRole('tab', { name: 'Traductions' }).click();
  const panel = page.getByRole('tabpanel', { name: 'Traductions' });
  await panel.getByRole('combobox', { name: 'Langue à modifier' }).selectOption('fr');
  await panel.getByRole('combobox', { name: 'Contenu à traduire' }).selectOption('/elements/nom/nom');
  await panel.getByRole('textbox', { name: 'Libellé de la question' }).fill('Nom du contact');
  expected.pages[0].elements[1].title.fr = 'Nom du contact';

  async function download(tab: string, button: string) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: button, exact: true }).click();
    const file = await pending;
    const path = info.outputPath(file.suggestedFilename());
    await file.saveAs(path);
    return JSON.parse(await readFile(path, 'utf8'));
  }

  const { path, definition: full } = await exportForm(page, info);
  // The final draft check downloads a different document with the same filename.
  await rename(path, info.outputPath('atelier.json'));
  const schema = await download('JSON', 'Exporter pour Creator');
  const styles = await download('Thème', 'Exporter le thème');
  expect(schema).toEqual(expected);
  expect(styles).toEqual(theme);
  expect(full).toEqual({ ...schema, formesquisseTheme: styles });
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await expect(dialog.getByRole('textbox', { name: 'Nom du contact' })).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Langue de l’aperçu' }).selectOption('en');
  await expect(dialog.getByRole('textbox', { name: 'Full name' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  await page.getByRole('link', { name: 'Ouvrir l’éditeur' }).click();
  expect((await exportForm(page, info)).definition).toEqual(draft);
});

test('termine le quiz réimporté à l’expiration de la dernière page', async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.goto('formesquisse-builder/');
  await confirmImport(page, 'docs/exemples/parite-creator-quiz.json');
  const { path } = await exportForm(page, info);
  await confirmImport(page, path);
  await page.getByRole('link', { name: 'Tester le brouillon' }).click();
  await page.getByRole('button', { name: 'Démarrer le quiz' }).click();
  await page.getByText('10', { exact: true }).click();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await page.getByText('Le lendemain', { exact: true }).click();
  await expect(page.getByText('Bonnes réponses : 1 sur 2.', { exact: true })).toBeVisible({ timeout: 25_000 });
});
