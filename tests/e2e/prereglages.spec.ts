import { test, expect } from '@playwright/test';

test('transfère les profils auteur et relecteur sans modifier le formulaire', async ({ page, context }, info) => {
  const demo = 'formesquisse-builder/';
  await page.goto(demo);
  await page.getByText('Options de la démo').click();
  const panel = page.locator('.fq-presets');
  await panel.locator('summary').first().press('Enter');
  const paths: string[] = [];
  for (const model of ['Auteur', 'Relecteur']) {
    await panel.getByRole('button', { name: model, exact: true }).click();
    await panel.getByLabel('Nom du préréglage').fill(model + ' test');
    if (model === 'Auteur') {
      await panel.getByLabel('Thème', { exact: true }).uncheck();
      await panel.getByText(/Types de questions et panneaux/).click();
      await panel.getByLabel('Nombre', { exact: true }).uncheck();
    }
    const download = page.waitForEvent('download');
    await panel.getByText('Exporter le préréglage').click();
    const path = info.outputPath(model + '.json');
    await (await download).saveAs(path);
    paths.push(path);
  }

  const other = await context.newPage();
  await other.goto(demo);
  const editor = other.locator('.fq-editor');
  await editor.getByText('Texte', { exact: true }).click();
  const label = editor.getByLabel('Libellé', { exact: true });
  await label.fill('Projet');
  await label.blur();
  await other.getByText('Options de la démo').click();
  const controls = other.locator('.fq-presets');
  await controls.locator('summary').first().press('Enter');
  const apply = controls.getByText('Appliquer le préréglage');
  for (const i of [1, 0]) {
    const chooser = other.waitForEvent('filechooser');
    await controls.getByText('Importer un préréglage').click();
    await (await chooser).setFiles(paths[i]);
    await expect(controls.getByRole('status')).toContainText('chargé');
    await expect(label).toBeEnabled({ enabled: i === 1 });
    await apply.press('Enter');
    await expect(apply).toBeFocused();
    await expect(label).toHaveValue('Projet');
    await expect(label).toBeEnabled({ enabled: i === 0 });
    await expect(editor.getByLabel('Nom technique')).toHaveCount(i ? 0 : 1);
    await expect(editor.getByRole('tab', { name: 'JSON' })).toHaveCount(i ? 0 : 1);
    await expect(editor.getByRole('tab', { name: 'Thème' })).toHaveCount(0);
    await expect(editor.getByRole('button', { name: 'Importer le JSON' })).toBeEnabled({ enabled: i === 0 });
    await expect(editor.getByRole('button', { name: 'Aperçu', exact: true })).toBeEnabled();
    await expect(editor.getByRole('button', { name: /^Nombre / })).toBeHidden();
  }
  await controls.getByLabel('Nom du préréglage').fill('En attente');
  await controls.locator('input[type=file]').setInputFiles({
    name: 'form.json', mimeType: 'application/json', buffer: Buffer.from('{"pages":[]}'),
  });
  await expect(controls.getByRole('alert')).toContainText('Import impossible');
  await expect(controls.getByLabel('Nom du préréglage')).toHaveValue('En attente');
  await expect(label).toHaveValue('Projet');
});
