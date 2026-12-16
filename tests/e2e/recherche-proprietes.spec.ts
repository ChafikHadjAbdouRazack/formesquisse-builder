import { expect, test } from '@playwright/test';
import { addQuestion } from './parcours';

test('filtre les propriétés disponibles de la sélection sans parcourir les valeurs', async ({ page }) => {
  await page.goto('formesquisse-builder/');
  await addQuestion(page, 'Texte', 'Nom confidentiel');
  const panel = page.getByRole('complementary', { name: 'Propriétés' });
  const search = panel.getByRole('searchbox', { name: 'Rechercher une propriété' });
  const required = panel.getByLabel('Réponse obligatoire');
  const empty = panel.getByText('Aucun résultat.');
  for (const term of ['obligatoire', 'ISrequired', 'reponse obligatoire']) {
    await search.fill(term);
    await expect(required).toBeVisible();
    await expect(panel.getByLabel('Libellé', { exact: true })).toBeHidden();
  }
  await search.fill('isRequired');
  await expect(panel.getByText('1 résultat', { exact: true })).toBeVisible();
  await search.fill('longueur');
  await expect(panel.getByText('Validations avancées')).toBeVisible();
  await panel.getByText('Validations avancées').click();
  await expect(panel.getByText('Longueur et format')).toBeVisible();
  await search.fill('confidentiel');
  await expect(empty).toBeVisible();
  await panel.getByRole('button', { name: 'Effacer' }).press('Enter');
  await expect(search).toBeFocused();
  await expect(panel.getByLabel('Libellé', { exact: true })).toHaveValue('Nom confidentiel');
  await search.fill('parametres de saisie');
  await expect(panel.getByText(/^[2-9] résultats$/)).toBeVisible();
  await panel.getByLabel('Format de saisie').selectOption('number');
  await expect(panel.getByLabel('Pas numérique')).toBeVisible();
  await search.fill('maskType');
  await expect(empty).toBeVisible();
  await page.getByRole('button', { name: 'Modifier la page' }).click();
  await expect(search).toHaveValue('');
  await search.fill('navigationTitle');
  await expect(panel.getByLabel('Libellé dans la progression')).toBeVisible();
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  for (const [type, property, label] of [
    ['Panneau', 'title', 'Titre du panneau'],
    ['Matrice à choix unique', 'rows', 'Lignes'],
  ]) {
    await palette.getByText(type, { exact: true }).click();
    await search.fill('maskType');
    await expect(empty).toBeVisible();
    await search.fill(property);
    await expect(panel.getByText(label, { exact: true })).toBeVisible();
  }
});

test('respecte les restrictions de l’hôte et la lecture seule sans sauvegarde', async ({ page }) => {
  await page.goto('exemple-react/');
  await addQuestion(page, 'Texte', 'Champ privé');
  const search = page.getByRole('searchbox', { name: 'Rechercher une propriété' });
  await page.evaluate(() => localStorage.removeItem('exemple-react.formulaire'));
  await search.fill('description');
  await expect(page.getByLabel('Texte d’aide', { exact: true })).toBeVisible();
  await page.getByLabel('Limiter l’éditeur').check();
  await expect(page.getByText('Aucun résultat.')).toBeVisible();
  await page.getByLabel('Lecture seule').check();
  await search.fill('isRequired');
  await expect(page.getByLabel('Réponse obligatoire')).toBeDisabled();
  await expect(page.getByText('1 résultat', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('exemple-react.formulaire'))).toBeNull();
});

test('utilise les libellés anglais en lecture de droite à gauche sur mobile', async ({ page }) => {
  await page.goto('formesquisse-builder/');
  await addQuestion(page, 'Texte', 'Contact');
  await page.getByText('Options de la démo').click();
  await page.getByText('Langue et apparence de l’éditeur', { exact: true }).click();
  await page.getByLabel('Langue de l’éditeur').selectOption('en');
  await page.getByLabel('Sens de lecture de l’éditeur').selectOption('rtl');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Properties', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Search properties' });
  await search.fill('required response');
  await expect(page.getByLabel('Required response')).toBeVisible();
  await search.fill('obligatoire');
  await expect(page.getByText('No results.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(search).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('indexe les aides sans indexer les réponses proposées ni le texte saisi', async ({ page }) => {
  await page.goto('formesquisse-builder/');
  await addQuestion(page, 'Choix multiple', 'Transport');
  const panel = page.getByRole('complementary', { name: 'Propriétés' });
  const search = panel.getByRole('searchbox');
  await panel.getByRole('textbox', { name: 'Option 1', exact: true }).fill('Funiculaire');
  await panel.getByLabel('Texte d’aide', { exact: true }).fill('Réservation confidentielle');
  await search.fill('cochez toutes');
  await expect(panel.getByText('Évaluation', { exact: true })).toBeVisible();
  for (const term of ['funiculaire', 'confidentielle']) {
    await search.fill(term);
    await expect(panel.getByText('Aucun résultat.')).toBeVisible();
  }
});
