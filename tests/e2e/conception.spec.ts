import { writeFile } from 'node:fs/promises';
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
