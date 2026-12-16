import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { confirmImport, exportForm } from './parcours';

const question = { type: 'text', name: 'code', title: 'Code du dossier' };
const host = { url: '/source/{code}', navigateToUrl: '/hote/{code}', navigateToUrlOnCondition: [{ url: '/hote/{code}' }] };

test('renomme en une étape les fins du formulaire et ouvre la bonne adresse après réimport', async ({ page }, info) => {
  const path = info.outputPath('source.json');
  const form = (name: string) => ({
    locale: 'fr', completeText: 'Valider', elements: [{ ...question, name, ...host }], metadata: host,
    navigateToUrl: `?mode=confirmation-test&fin=standard/{${name}}`,
    navigateToUrlOnCondition: [{ expression: `{${name}} = 'R42'`, url: `?mode=confirmation-test&fin=prioritaire/{${name}}` }],
    completedHtml: { fr: `<p>Dossier {${name}}</p>`, en: `<p>File {${name}}</p>` },
  });
  const example = JSON.parse(await readFile('docs/exemples/redirections.json', 'utf8'));
  await writeFile(path, JSON.stringify({ ...example, elements: [{ ...example.elements[0], ...host }], metadata: host }));
  await page.goto('formesquisse-builder/');
  await confirmImport(page, path);
  await page.getByRole('button', { name: question.title, exact: true }).click();
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const name = properties.getByLabel('Nom technique');
  await name.fill('reference');
  await name.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('navigateToUrlOnCondition[1].url');
  await dialog.getByRole('button', { name: 'Renommer la question' }).click();
  await expect(name).toBeFocused();
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  expect((await exportForm(page, info)).definition).toEqual(form('code'));
  await page.getByRole('button', { name: 'Rétablir', exact: true }).click();
  await properties.getByRole('button', { name: 'Supprimer la question' }).click();
  await expect(dialog).toContainText('Formulaire (navigateToUrl)');
  await expect(dialog.getByRole('button')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await expect(page.getByLabel('Adresse de redirection')).toHaveValue(form('reference').navigateToUrl);
  const saved = await exportForm(page, info);
  expect(saved.definition).toEqual(form('reference'));
  await confirmImport(page, saved.path);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await dialog.getByRole('textbox', { name: /Code du dossier/ }).fill('R42');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog.getByText('Dossier R42', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  await page.getByRole('link', { name: 'Tester le brouillon' }).click();
  await page.getByRole('textbox', { name: /Code du dossier/ }).fill('R42');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page).toHaveURL(/fin=prioritaire\/R42$/);
});

test('conserve la clé de réponse et protège une URL seule dans le paquet React', async ({ page }, info) => {
  const path = info.outputPath('alias.json');
  const source = { ...question, valueName: 'dossier' };
  const form = { locale: 'fr', elements: [source], navigateToUrl: '/fin/{dossier}' };
  await writeFile(path, JSON.stringify(form));
  await page.goto('exemple-react/');
  await confirmImport(page, path);
  await page.getByRole('button', { name: question.title, exact: true }).click();
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  await page.getByLabel('Lecture seule').check();
  await expect(properties.getByLabel('Nom technique')).toBeDisabled();
  await page.getByLabel('Lecture seule').uncheck();
  await properties.getByLabel('Nom technique').fill('reference');
  await properties.getByRole('button', { name: 'Vérifier le renommage' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Renommer la question' }).click();
  await properties.getByRole('button', { name: 'Supprimer la question' }).click();
  await expect(dialog).toContainText('Formulaire (navigateToUrl)');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  expect((await exportForm(page, info)).definition).toEqual({ ...form, elements: [{ ...source, name: 'reference' }] });
});

test('affiche les références ambiguës et manquantes en anglais et bloque un renommage incertain', async ({ page }, info) => {
  const path = info.outputPath('ambigu.json');
  const form = {
    elements: [question, { type: 'text', name: 'autre', valueName: 'code' }],
    navigateToUrl: '/fin/{code}', navigateToUrlOnCondition: [{ expression: 'true', url: '/{absent}' }],
  };
  await writeFile(path, JSON.stringify(form));
  await page.goto('formesquisse-builder/');
  await confirmImport(page, path);
  await page.getByText('Options de la démo').click();
  await page.getByText('Langue et apparence de l’éditeur', { exact: true }).click();
  await page.getByLabel('Langue de l’éditeur').selectOption('en');
  await page.getByText(/SurveyJS compatibility ·/).click();
  await expect(page.getByText(/Ambiguous reference “code”/)).toBeVisible();
  await expect(page.getByText(/Reference “absent” is missing/)).toBeVisible();
  await page.getByRole('button', { name: question.title, exact: true }).click();
  const name = page.getByLabel('Internal name', { exact: true });
  await name.fill('reference');
  await name.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Form (navigateToUrl)');
  await expect(dialog.getByRole('button')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(name).toHaveValue('code');
});
