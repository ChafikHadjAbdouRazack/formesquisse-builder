import { writeFile } from 'node:fs/promises';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { confirmImport, exportForm } from './parcours';

test('charge les autres langues à la demande avant le rendu espagnol et conserve la sélection', async ({ page }, info) => {
  const path = info.outputPath('espagnol.json');
  await writeFile(path, JSON.stringify({ locale: 'es', elements: [{ type: 'text', name: 'nombre', title: 'Nombre' }] }));
  const scripts: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto('formesquisse-builder/');
  await confirmImport(page, path);
  expect(scripts.some(url => /survey\.i18n-|survey-theme-editor-|survey-translations-editor-/.test(url))).toBe(false);
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Completar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Traductions' }).click();
  const language = page.getByLabel('Ajouter une langue');
  await language.selectOption('de');
  await page.getByRole('tab', { name: 'Concepteur' }).click();
  await page.getByRole('tab', { name: 'Traductions' }).click();
  await expect(language).toHaveValue('de');
});

test('copie une page traduite, déplace la copie et restaure les libellés', async ({ page }, info) => {
  await page.goto('formesquisse-builder/?mode=creator');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Dupliquer la page').press('Enter');
  await button('Avancer la page').press('Enter');
  await expect(button('Avancer la page')).toBeFocused();
  await button('Annuler').click();
  await button('Rétablir').click();
  const { definition } = await exportForm(page, info);
  const [copy, original] = definition.pages;
  expect(copy.name).not.toBe(original.name);
  expect(copy.title.fr).toBe('Inscription (copie)');
  expect(copy.elements[1].title.default).toBe('Full name');
  expect(copy.elements[1].name).not.toBe(original.elements[1].name);
  await button('Nom complet, obligatoire').click();
  await button('Dupliquer').click();
  const result = await exportForm(page, info);
  expect(result.definition.pages[0].elements[2].title).toMatchObject({
    default: expect.stringContaining('Full name'), fr: 'Nom complet (copie)',
  });
  await confirmImport(page, result.path);
  expect((await exportForm(page, info)).definition).toEqual(result.definition);
});

test('filtre la palette et dépose une question avant une autre, puis efface le brouillon', async ({ page }, info) => {
  await page.goto('formesquisse-builder/');
  await page.getByRole('button', { name: 'Ajouter une question', exact: true }).click();
  const filter = page.getByRole('searchbox', { name: 'Rechercher un type' });
  await expect(filter).toBeFocused();
  await filter.fill('nombre');
  const palette = page.getByRole('complementary', { name: 'Types de questions' });
  await expect(palette.getByText('Texte', { exact: true })).toHaveCount(0);
  await palette.getByText('Nombre', { exact: true }).click();
  await filter.fill('date');
  const date = palette.getByText('Date', { exact: true });
  await date.hover();
  await page.mouse.down();
  const card = page.locator('.fq-card-select').first();
  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
  await expect(page.locator('[data-drop-position="before"]')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.fq-card-select')).toHaveCount(2);
  // dnd-kit suppresses clicks for 50 ms after pointerup. Release this new click after that window.
  const { definition } = await exportForm(page, info, { delay: 75 });
  expect(definition.pages[0].elements.map((q: {inputType: string}) => q.inputType)).toEqual(['date', 'number']);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.locator('.fq-card-select')).toHaveCount(1);
  await page.getByText('Options de la démo').click();
  page.once('dialog', dialog => dialog.accept());
  await page.getByText('Effacer le brouillon local').click();
  await page.reload();
  await expect(page.locator('.fq-card-select')).toHaveCount(0);
});

async function dragType(page: Page, label: string, target: Locator, x = 0.5, y = 0.75) {
  await page.getByRole('searchbox', { name: 'Rechercher un type' }).fill(label);
  await page.locator('.fq-palette-button').getByText(label, { exact: true }).hover();
  await page.mouse.down();
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 14 });
  await expect(page.locator('.fq-palette-preview')).toHaveText(label);
  await expect(page.locator('[data-drop-position], [data-drop-target]')).toHaveCount(1);
}

test('ajoute en fin de page puis insère un modèle personnalisé entre deux cartes', async ({ page }, info) => {
  await page.goto('exemple-react/');
  await page.getByRole('checkbox', { name: 'Utiliser la palette personnalisée' }).check();
  await page.getByText('Réponse courte', { exact: true }).click();
  const cards = page.locator('.fq-card-slot');
  await dragType(page, 'Date', cards.first());
  await expect(page.locator('[data-drop-position="after"]')).toBeVisible();
  await page.mouse.up();
  await expect(cards).toHaveCount(2);
  await dragType(page, 'Coordonnées complètes', cards.nth(1), 0.5, 0.15);
  await expect(page.locator('[data-drop-position="before"]')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.fq-card-select').nth(1)).toHaveText('Vos coordonnées');
  const { definition } = await exportForm(page, info, { delay: 75 });
  const fields = definition.pages[0].elements;
  expect(fields).toMatchObject([{ type: 'text' }, { type: 'formesquisse-coordonnees' }, { inputType: 'date' }]);
  expect(new Set(fields.map((field: { name: string }) => field.name)).size).toBe(3);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  expect((await exportForm(page, info)).definition.pages[0].elements).toEqual([fields[0], fields[2]]);
});

test('préfère la colonne imbriquée puis distingue le panneau de son modèle répétable', async ({ page }, info) => {
  const path = info.outputPath('panneaux.json');
  await writeFile(path, JSON.stringify({ pages: [{ name: 'page', elements: [
    { type: 'panel', name: 'outer', elements: [
      { type: 'paneldynamic', name: 'inner', templateElements: [
        { type: 'text', name: 'question_1' }, { type: 'text', name: 'b', startWithNewLine: false },
      ] },
    ] },
  ] }] }));
  await page.goto('formesquisse-builder/');
  await confirmImport(page, path);
  const columns = page.locator('[data-columns]');
  await dragType(page, 'Date', columns.first().locator('.fq-card-slot'), 0.85);
  await expect(columns.first()).toHaveAttribute('data-drop-position', 'after');
  expect(await columns.first().evaluate(node => getComputedStyle(node, '::after').width)).toBe('3px');
  await page.mouse.up();
  await expect(page.locator('.fq-card-slot')).toHaveCount(5);
  await dragType(page, 'Date', page.locator('.fq-card-slot').nth(1));
  await expect(page.locator('[data-panel][data-drop-position="after"]')).toHaveCount(1);
  await page.mouse.up();
  const { definition } = await exportForm(page, info, { delay: 75 });
  const siblings = definition.pages[0].elements[0].elements;
  expect(siblings).toMatchObject([{ type: 'paneldynamic', templateElements: [
    { name: 'question_1' }, { inputType: 'date' }, { name: 'b' },
  ] }, { inputType: 'date' }]);
  expect(new Set(['question_1', siblings[0].templateElements[1].name, siblings[1].name]).size).toBe(3);
});

test('dépose sur une page vide, en fin de liste et sur une autre page', async ({ page }, info) => {
  await page.goto('formesquisse-builder/');
  await page.getByRole('button', { name: 'Ajouter une page' }).click();
  for (const selector of ['.fq-editor-empty-page', '.fq-page-end', '.fq-page-button']) {
    const target = page.locator(selector).first();
    await dragType(page, 'Date', target);
    await expect(target).toHaveAttribute('data-drop-target', 'true');
    await page.mouse.up();
    await expect(page.locator('.fq-palette-preview')).toHaveCount(0);
  }
  await expect(page.locator('.fq-page-button').first()).toHaveAttribute('aria-current', 'page');
  const { definition } = await exportForm(page, info, { delay: 75 });
  expect(definition.pages.map((p: { elements: unknown[] }) => p.elements.length)).toEqual([1, 2]);
});

test('déplace une carte sans recréer le champ référencé ni afficher le type de la palette', async ({ page }, info) => {
  const path = info.outputPath('deplacement.json');
  const source = { type: 'text', name: 'contact', title: 'Contact' };
  const dependent = { type: 'text', name: 'details', visibleIf: '{contact} notempty' };
  await writeFile(path, JSON.stringify({ pages: [{ name: 'page', elements: [source, dependent] }] }));
  await page.goto('formesquisse-builder/');
  await confirmImport(page, path);
  await page.locator('.fq-drag-handle').first().hover();
  await page.mouse.down();
  const box = (await page.locator('.fq-card-slot').last().boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 10, { steps: 12 });
  await expect(page.locator('.fq-card-slot[data-drop-position="after"]')).toBeVisible();
  await expect(page.locator('.fq-palette-preview')).toHaveCount(0);
  await page.mouse.up();
  expect((await exportForm(page, info, { delay: 75 })).definition.pages[0].elements).toEqual([dependent, source]);
});

test.describe('Insertion depuis la palette', () => {
  test.use({ hasTouch: true });

  test('produit le même JSON à 390 px et au clavier en navigation par liste RTL', async ({ page }, info) => {
    const path = info.outputPath('deux-pages.json');
    await writeFile(path, JSON.stringify({ pages: [
      { name: 'Accueil', elements: [] },
      { name: 'Séjour', elements: [{ type: 'paneldynamic', name: 'Voyageurs', templateElements: [
        { type: 'text', name: 'Nom' }, { type: 'text', name: 'Prénom', startWithNewLine: false },
      ] }] },
    ] }));
    await page.goto('formesquisse-builder/');
    async function configureDesigner() {
      await page.getByText('Options de la démo').click();
      await page.getByText('Aperçu et réglages du concepteur').click();
      await page.getByLabel('Navigation dans le concepteur').selectOption('select');
      await page.getByText('Langue et apparence de l’éditeur').click();
      await page.getByLabel('Sens de lecture de l’éditeur').selectOption('rtl');
      await page.getByText('Options de la démo').click();
    }
    await configureDesigner();
    const source = page.getByRole('button', { name: 'Insérer à… Date', exact: true });
    const dialog = page.getByRole('dialog');
    await confirmImport(page, path);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Palette', exact: true }).tap();
    await source.tap();
    await dialog.getByLabel('Page de destination').selectOption({ index: 1 });
    await dialog.getByLabel('Conteneur').selectOption({ index: 1 });
    await dialog.getByLabel('Position d’insertion').selectOption({ index: 1 });
    await expect(dialog).toBeInViewport();
    await dialog.getByRole('button', { name: 'Insérer' }).tap();
    await expect(page.locator('.fq-card-select').nth(2)).toBeFocused();
    const mobile = (await exportForm(page, info)).definition;
    expect(mobile.pages[1].elements[0].templateElements).toMatchObject([
      { name: 'Nom' }, { inputType: 'date' }, { name: 'Prénom' },
    ]);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await confirmImport(page, path);
    // Start both gestures from the same saved draft and identity counter.
    await page.reload();
    await configureDesigner();
    await source.press('Enter');
    await page.keyboard.press('Escape');
    await expect(source).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog.getByLabel('Page de destination')).toBeFocused();
    for (const select of await dialog.getByRole('combobox').all()) {
      await expect(select).toBeFocused();
      await page.keyboard.press('2');
      await expect(select.locator('option:checked')).toHaveText(/^2 ·/);
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('.fq-card-select').nth(2)).toBeFocused();
    expect((await exportForm(page, info)).definition).toEqual(mobile);
  });
});

test('survole une autre page et annule sans ajout ni changement de sélection', async ({ page }, info) => {
  await page.goto('formesquisse-builder/');
  await page.getByRole('button', { name: 'Ajouter une page' }).click();
  const pages = page.locator('.fq-page-button');
  for (const cancel of ['escape', 'interruption', 'sortie']) {
    await dragType(page, 'Date', pages.first());
    await expect(pages.first()).toHaveAttribute('aria-current', 'page');
    if (cancel === 'escape') await page.keyboard.press('Escape');
    if (cancel === 'interruption') await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointercancel')));
    if (cancel === 'sortie') await page.mouse.move(3, 3);
    await page.mouse.up();
    await expect(page.locator('.fq-palette-preview')).toHaveCount(0);
    await expect(page.locator('.fq-palette-button').filter({ hasText: 'Date' }).first()).toBeFocused();
    await expect(pages.last()).toHaveAttribute('aria-current', 'page');
  }
  expect((await exportForm(page, info, { delay: 75 })).definition.pages.map((p: { elements: unknown[] }) => p.elements.length)).toEqual([0, 0]);
});

test('respecte le refus de l’hôte dans l’archive React et rend le focus à la source', async ({ page }) => {
  await page.goto('exemple-react/');
  await page.getByLabel('Activer les extensions').check();
  const source = page.getByRole('button', { name: 'Insérer à… Oui / Non' });
  await source.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Insérer' }).click();
  await expect(page.getByRole('alert')).toContainText('Question Oui / Non interdite');
  await expect(source).toBeFocused();
  await expect(page.locator('.fq-card-select')).toHaveCount(0);
});

test('défile au toucher sur le texte et entraîne la page au bord depuis l’icône', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('formesquisse-builder/');
  await page.getByRole('button', { name: 'Palette', exact: true }).click();
  const client = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchCancel', x: number, y: number) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchCancel' ? [] : [{ x, y }] });
  const item = page.locator('.fq-palette-button').nth(3);
  const scroll = () => page.evaluate(() => window.scrollY);
  await item.evaluate(node => node.scrollIntoView({ block: 'center' }));
  const start = await scroll();
  const label = (await item.locator('strong').boundingBox())!;
  await touch('touchStart', label.x + 4, label.y);
  await touch('touchMove', label.x + 4, label.y - 50);
  await touch('touchMove', label.x + 4, label.y - 100);
  await touch('touchCancel', 0, 0);
  await expect.poll(scroll).toBeGreaterThan(start);
  await expect(page.locator('.fq-palette-preview')).toHaveCount(0);
  const icon = (await item.locator('.fq-type-icon').boundingBox())!;
  await touch('touchStart', icon.x + 10, icon.y + 10);
  await touch('touchMove', icon.x + 10, icon.y + 30);
  await expect(page.locator('.fq-palette-preview')).toBeVisible();
  const previous = await scroll();
  await touch('touchMove', icon.x + 10, 836);
  await expect.poll(scroll).toBeGreaterThan(previous);
  await touch('touchCancel', 0, 0);
  await expect(item).toBeFocused();
  await expect(page.locator('.fq-card-select')).toHaveCount(0);
});

test('préserve la sélection et la saisie pendant le repli, l’aperçu et le changement de largeur', async ({ page }) => {
  await page.goto('formesquisse-builder/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const palette = button('Palette');
  const properties = button('Propriétés');
  await expect(button('Ajouter une question')).toBeInViewport();
  await palette.click();
  await expect(palette).toHaveAttribute('aria-expanded', 'false');
  await button('Ajouter une question').click();
  await expect(button('Fermer la palette')).toBeFocused();
  await page.locator('.fq-palette-button').getByText('Texte', { exact: true }).click();
  await confirmImport(page, 'docs/exemples/inscription-atelier.json');
  const card = page.locator('.fq-card-select').first();
  await card.click();
  await button('Fermer la palette').click();
  await expect(palette).toBeFocused();
  await expect(properties).toHaveAttribute('aria-expanded', 'true');
  await button('Aperçu').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card).toBeFocused();
  await expect(card).toHaveAttribute('aria-pressed', 'true');
  await expect(palette).toHaveAttribute('aria-expanded', 'false');

  const name = page.getByLabel('Nom technique', { exact: true });
  await name.fill('format');
  await properties.click();
  await expect(name).toBeHidden();
  await properties.click();
  await expect(name).toHaveValue('format');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await name.focus();
  await page.setViewportSize({ width: 683, height: 425 });
  await expect(name).toBeFocused();
  await expect(name).toBeInViewport({ ratio: 1 });
  await palette.click();
  await expect(properties).toHaveAttribute('aria-expanded', 'false');
  await expect(button('Fermer la palette')).toBeFocused();
});

test('édite sur la carte sans modifier les autres traductions ni les identifiants', async ({ page }, info) => {
  await page.goto('formesquisse-builder/?mode=creator');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const input = page.locator('.fq-card-title-input');
  await button('Renommer la page').click();
  await input.fill('Participants');
  await input.press('Enter');
  await expect(button('Renommer la page')).toBeFocused();
  await expect(page.getByLabel('Titre de la page', { exact: true })).toHaveValue('Participants');
  await button('Nom complet, obligatoire').click();
  await button('Modifier le libellé').press('Enter');
  await input.fill('Abandon');
  await input.press('Escape');
  await expect(button('Modifier le libellé')).toBeFocused();
  const label = page.getByLabel('Libellé', { exact: true });
  await expect(label).toHaveValue('Nom complet');
  await button('Modifier le libellé').click();
  await input.fill('Identité');
  await input.press('Enter');
  await expect(label).toHaveValue('Identité');
  await button('Annuler').click();
  await expect(label).toHaveValue('Nom complet');
  await button('Rétablir').click();
  await expect(label).toHaveValue('Identité');
  await label.fill('Nom du participant');
  await expect(button('Nom du participant, obligatoire')).toBeVisible();
  await button('Obligatoire').click();
  await expect(page.getByRole('checkbox', { name: 'Réponse obligatoire', exact: true })).not.toBeChecked();
  const { definition } = await exportForm(page, info);
  expect(definition.pages[0]).toMatchObject({ name: 'inscription', title: { default: 'Registration', fr: 'Participants' } });
  expect(definition.pages[0].elements[1]).toMatchObject({
    name: 'nom', title: { default: 'Full name', fr: 'Nom du participant' }, isRequired: false,
  });
});

test('garde les avertissements et la sélection depuis les actions de la carte', async ({ page }) => {
  await page.goto('formesquisse-builder/?mode=creator');
  const card = page.locator('.fq-question-card[data-selected]');
  await page.getByRole('button', { name: 'Comment participez-vous ?, obligatoire' }).click();
  await card.getByText('Actions de la carte').click();
  const remove = card.getByRole('button', { name: 'Supprimer la question' });
  await remove.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Votre groupe');
  await page.keyboard.press('Escape');
  await expect(remove).toBeFocused();
  await remove.click();
  await dialog.getByRole('button', { name: 'Supprimer la question' }).click();
  await expect(card.getByRole('button', { name: 'Nom complet, obligatoire' })).toBeFocused();
  await card.getByText('Actions de la carte').click();
  await card.getByRole('button', { name: 'Dupliquer' }).click();
  await expect(card).toContainText('Nom complet (copie)');
  await card.getByText('Actions de la carte').click();
  await card.getByRole('button', { name: 'Monter' }).click();
  await expect(page.locator('.fq-question-card').first()).toContainText('Nom complet (copie)');
});

for (const width of [390, 768, 1366]) {
  test(`retrouve un nom en double masqué et revient au devis à ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto('formesquisse-builder/');
    await confirmImport(page, 'docs/exemples/demande-de-devis.json');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const properties = button('Propriétés');
    const card = page.locator('.fq-card-select').first();
    await card.press('Enter');
    if (width < 820) {
      await expect(page.locator('.fq-selection-path')).toHaveText('Coordonnées › Nom complet');
      await properties.focus();
      const top = await page.evaluate(() => scrollY);
      await page.keyboard.press('Enter');
      await expect(button('Fermer les propriétés')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(properties).toBeFocused();
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
      await properties.press('Enter');
    }
    const name = page.getByLabel('Nom technique', { exact: true });
    await name.fill('statut');
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    const search = page.getByLabel('Rechercher une propriété');
    await search.fill('introuvable');
    await expect(name).toBeHidden();
    await button('Fermer les propriétés').press('Enter');
    await page.getByRole('button', { name: /^Corriger 1 ·/ }).press('Enter');
    await expect(search).toHaveValue('');
    await expect(name).toBeFocused();
    await expect(name).toBeInViewport({ ratio: 1 });
    await name.fill('client');
    await expect(page.locator('.fq-correct')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await button('Projet').press('Enter');
    await card.press('Enter');
    await button('Aperçu').press('Enter');
    const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
    await preview.getByRole('textbox', { name: /Nom complet/ }).fill('Amina');
    const activity = preview.getByRole('textbox', { name: /Précisez votre activité/ });
    await preview.getByRole('radio', { name: 'Particulier' }).press('Space');
    await preview.getByRole('button', { name: 'Suivant' }).press('Enter');
    await expect(preview.getByRole('textbox', { name: /Décrivez votre projet/ })).toBeVisible();
    await expect(activity).toBeHidden();
    await preview.getByRole('button', { name: 'Précédent' }).press('Enter');
    await preview.getByRole('radio', { name: 'Entreprise' }).press('Space');
    await preview.getByRole('button', { name: 'Suivant' }).press('Enter');
    await expect(activity).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(card).toBeFocused();
    await expect(card).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('garde le chemin et la position dans une longue page imbriquée', async ({ page }, info) => {
  const path = info.outputPath('long.json');
  const elements = Array.from({ length: 40 }, (_, i) => ({ type: 'text', name: 'champ' + i }));
  await writeFile(path, JSON.stringify({ pages: [{ name: 'Devis', elements: [
    ...elements, { type: 'panel', name: 'Contact', elements: [
      { type: 'panel', name: 'Adresse', elements: [{ type: 'text', name: 'Ville' }] },
    ] },
  ] }] }));
  await page.setViewportSize({ width: 390, height: 420 });
  await page.goto('formesquisse-builder/');
  await confirmImport(page, path);
  const card = page.locator('.fq-card-select').last();
  await card.press('Enter');
  await expect(page.locator('.fq-selection-path')).toHaveText('Devis › Contact › Adresse › Ville');
  const palette = page.getByRole('button', { name: 'Palette', exact: true });
  await expect(palette).toBeInViewport();
  const top = await page.evaluate(() => scrollY);
  await palette.click();
  await expect(page.getByRole('button', { name: 'Fermer la palette' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(palette).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
  await page.getByRole('button', { name: 'Formulaire', exact: true }).press('Enter');
  await expect(card).toBeFocused();
  await expect(card).toBeInViewport();
});
