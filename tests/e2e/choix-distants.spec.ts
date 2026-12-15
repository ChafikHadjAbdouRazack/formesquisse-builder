import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { confirmImport, exportForm } from './parcours';

const city = { type: 'text', name: 'ville', title: 'Ville' };
const room = {
  type: 'dropdown', name: 'salle', title: 'Salle',
  choicesByUrl: { url: '/api/salles?ville={ville}', valueName: 'id', titleName: 'label' },
};

test('chaque copie interroge sa propre ville après rétablissement et réimport', async ({ page }, info) => {
  const path = info.outputPath('source.json');
  const referenceExterne = { text: '{ville}', expression: '{ville}' };
  await writeFile(path, JSON.stringify({ locale: 'fr', pages: [{ name: 'site', elements: [
    city, { ...room, title: 'Salle de {ville}', visibleIf: '{ville} notempty', referenceExterne },
  ] }] }));
  await page.route('**/api/salles?*', route => {
    const ville = new URL(route.request().url()).searchParams.get('ville');
    return route.fulfill({ json: [{ id: ville, label: 'Choix ' + ville }] });
  });
  await page.goto('exemple-react/');
  await confirmImport(page, path);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await click('Dupliquer la page');
  await click('Annuler');
  await click('Rétablir');
  const saved = await exportForm(page, info);
  const [copiedCity, copiedRoom] = saved.definition.pages[1].elements;
  expect(copiedCity.name).not.toBe('ville');
  expect(copiedRoom.choicesByUrl.url).toBe('/api/salles?ville={' + copiedCity.name + '}');
  expect(copiedRoom.referenceExterne).toEqual(referenceExterne);
  await confirmImport(page, saved.path);
  await click('Aperçu');
  const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
  await preview.getByRole('textbox', { name: /Ville/ }).fill('Cotonou');
  await preview.getByRole('button', { name: 'Suivant' }).click();
  const input = preview.getByRole('textbox', { name: /Ville/ });
  await input.fill('Parakou');
  await input.press('Tab');
  await expect(preview.getByRole('combobox', { name: /Salle de Parakou/ })).toHaveCount(1);
  await preview.getByRole('button', { name: 'Choisir', exact: true }).click();
  await expect(page.getByText('Choix Parakou', { exact: true })).toBeVisible();
  await expect(page.getByText('Choix Cotonou', { exact: true })).toHaveCount(0);
});

test('une référence dans la seule URL protège le champ du renommage et de la suppression', async ({ page }, info) => {
  const path = info.outputPath('source.json');
  const form = { locale: 'fr', pages: [{ name: 'site', elements: [city, room] }] };
  await writeFile(path, JSON.stringify(form));
  await page.goto('exemple-react/');
  await confirmImport(page, path);
  await page.getByRole('button', { name: 'Ville', exact: true }).click();
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await properties.getByLabel('Nom technique').fill('commune');
  for (const action of ['Vérifier le renommage', 'Supprimer la question']) {
    await properties.getByRole('button', { name: action }).click();
    const warning = page.getByRole('dialog');
    await expect(warning).toContainText('Salle (choicesByUrl.url)');
    await expect(warning.getByRole('button')).toHaveCount(1);
    await warning.getByRole('button', { name: 'Fermer' }).click();
  }
  expect((await exportForm(page, info)).definition).toEqual(form);
});
