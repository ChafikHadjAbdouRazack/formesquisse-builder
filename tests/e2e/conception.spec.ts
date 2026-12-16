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
