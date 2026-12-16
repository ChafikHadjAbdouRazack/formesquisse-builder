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
  await expect(panel.getByText('Longueur et format')).toBeVisible();
  await search.fill('confidentiel');
  await expect(empty).toBeVisible();
  await panel.getByRole('button', { name: 'Effacer' }).press('Enter');
  await expect(search).toBeFocused();
  await expect(panel.getByLabel('Libellé', { exact: true })).toHaveValue('Nom confidentiel');
  await expect(panel.getByText('Longueur et format')).toBeHidden();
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
  await page.getByRole('checkbox', { name: 'Lecture seule' }).check();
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
  await search.press('Enter');
  await expect(page.getByLabel('Required response')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await search.fill('obligatoire');
  await expect(page.getByText('No results.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(search).toBeFocused();
  await search.fill('required');
  await page.getByRole('button', { name: 'Close properties' }).press('Escape');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await search.press('Escape');
  await expect(search).toBeHidden();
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

test('ouvre temporairement les groupes hôtes et permet une modification annulable', async ({ page }) => {
  await page.goto('exemple-react/');
  await page.getByLabel('Utiliser la palette personnalisée').check();
  const panel = page.getByRole('complementary', { name: 'Propriétés' });
  const search = panel.getByRole('searchbox');
  await search.fill('codeTraitement');
  await expect(panel.getByLabel('Code de traitement')).toBeVisible();
  await page.getByText('Modèles de contact', { exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Coordonnées complètes', exact: true }).press('Enter');
  await expect(search).toHaveValue('');
  const channel = panel.getByLabel('Canal de suivi');
  await panel.getByText('Suivi du contact', { exact: true }).click();
  await expect(channel).toBeHidden();
  await search.fill('suivi du contact');
  await expect(panel.getByRole('status')).toHaveText('2 résultats');
  await search.fill('traiter ce contact');
  await expect(panel.getByLabel('Code interne')).toBeHidden();
  await search.fill('canalDeSuivi');
  await search.press('Enter');
  await expect(channel).toBeFocused();
  await channel.selectOption('telephone');
  await channel.press('Escape');
  await expect(channel).toBeHidden();
  await expect(panel.getByLabel('Dossier interne')).toBeVisible();
  await page.getByRole('group', { name: 'Historique' }).getByRole('button', { name: 'Annuler' }).click();
  await search.fill('canalDeSuivi');
  await expect(channel).toHaveValue('');
  await page.getByRole('checkbox', { name: 'Lecture seule' }).check();
  await search.press('Enter');
  await expect(search).toBeFocused();
  await expect(channel).toBeDisabled();
  await search.fill('telephone');
  await expect(panel.getByText('Aucun résultat.')).toBeVisible();
});

test('conserve la saisie invalide, son erreur et une section déjà ouverte', async ({ page }) => {
  await page.goto('formesquisse-builder/');
  await addQuestion(page, 'Texte', 'Contact');
  const panel = page.getByRole('complementary', { name: 'Propriétés' });
  const search = panel.getByRole('searchbox');
  const name = panel.getByLabel('Nom technique');
  await panel.getByText('Validations avancées').click();
  await name.fill('   ');
  await search.fill('isRequired');
  await expect(name).toBeHidden();
  await search.press('Escape');
  await expect(name).toHaveValue('   ');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(panel.getByText('Saisissez un nom technique.')).toBeVisible();
  await expect(panel.getByText('Longueur et format')).toBeVisible();
});
