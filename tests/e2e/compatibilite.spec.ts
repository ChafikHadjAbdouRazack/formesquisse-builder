import { expect, test } from '@playwright/test';
import { addQuestion, confirmImport, exportForm } from './parcours';

for (const example of ['react', 'ssr']) {
  test(`archive npm · exemple ${example} · édition, aperçu et aller-retour JSON`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
    });

    const response = await page.goto(`exemple-${example}/`);
    if (example === 'ssr') {
      expect(await response!.text()).toContain('<div id="root"><p>Chargement de l’éditeur…</p></div>');
      await expect(page.getByText('Chargement de l’éditeur…')).toHaveCount(0);
    }

    await addQuestion(page, 'Texte', 'Nom du contact');
    await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
    const preview = page.getByRole('dialog', { name: 'Aperçu du formulaire' });
    const input = preview.getByRole('textbox', { name: /Nom du contact/ });
    await input.fill('Léa');
    await expect(input).toHaveValue('Léa');
    await page.keyboard.press('Escape');
    await expect(preview).toBeHidden();

    const { path, definition } = await exportForm(page, testInfo);
    expect(definition.pages[0].elements).toContainEqual(expect.objectContaining({
      type: 'text', title: 'Nom du contact',
    }));
    await addQuestion(page, 'Oui / Non', 'À supprimer');
    await confirmImport(page, path);
    expect((await exportForm(page, testInfo)).definition).toEqual(definition);
    expect(errors).toEqual([]);
  });
}
