import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { confirmImport } from './parcours';

test('soumet une seule fois les réponses validées et réessaie avec la même pièce après erreurs HTTP et réseau', async ({ page }, info) => {
  const requests: { id: string; body: string | null }[] = [];
  const pending = Promise.withResolvers<void>();
  await page.route('**/api/reponses', async route => {
    const request = route.request();
    expect(request.method()).toBe('POST');
    requests.push({ id: request.headers()['idempotency-key'], body: request.postData() });
    if (requests.length === 1) {
      await pending.promise;
      await route.fulfill({ status: 503 });
    } else if (requests.length === 2) await route.abort();
    else await route.fulfill({ status: 201 });
  });
  const path = info.outputPath('contact.json');
  await writeFile(path, JSON.stringify({
    locale: 'fr', completedHtml: '<h3>Demande reçue</h3>',
    elements: [
      { type: 'text', name: 'nom', title: 'Nom complet', isRequired: true },
      { type: 'file', name: 'piece', title: 'Justificatif', allowMultiple: true, showPreview: true, acceptedTypes: '.txt,text/plain', storeDataAsText: false, waitForUpload: true },
    ],
  }));
  await page.goto('exemple-react/');
  await confirmImport(page, path);
  await page.getByLabel('Envoyer les réponses à /api/reponses').check();
  await page.getByRole('button', { name: 'Tester la soumission API' }).click();
  const finish = page.getByRole('button', { name: 'Terminer', exact: true });
  await finish.click();
  await expect(page.locator('[data-name="nom"] input')).toHaveAttribute('aria-invalid', 'true');
  expect(requests).toHaveLength(0);
  await page.locator('[data-name="nom"] input').fill('Amina');
  await page.locator('[data-name="nom"] input').blur();
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-name="piece"] label[for]').click();
  await (await chooser).setFiles({
    name: 'preuve.txt', mimeType: 'text/plain', buffer: Buffer.from('preuve'),
  });
  await expect(page.getByRole('link', { name: 'preuve.txt' })).toBeVisible();
  await finish.evaluate(button => { button.click(); button.click(); });
  await expect(page.getByRole('status').filter({ hasText: 'Envoi en cours' })).toBeVisible();
  const confirmation = page.getByText('Demande reçue', { exact: true });
  await expect(confirmation).toBeHidden();
  await expect(finish).toBeHidden();
  await expect.poll(() => requests.length).toBe(1);
  expect(requests[0].id).toBeTruthy();
  expect(JSON.parse(requests[0].body!)).toEqual({
    nom: 'Amina', piece: [{ name: 'preuve.txt', type: 'text/plain', content: 'piece-test-1' }],
  });
  pending.resolve();
  const retry = page.getByRole('button', { name: 'Réessayer' });
  for (const count of [1, 2]) {
    await expect.poll(() => requests.length).toBe(count);
    await expect(page.getByRole('alert')).toContainText('L’envoi a échoué');
    await expect(confirmation).toBeHidden();
    await expect(retry).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(confirmation).toBeVisible();
  await expect(retry).toBeHidden();
  await expect(page.getByText('Tentatives d’envoi : 3')).toBeVisible();
  expect(requests).toEqual([requests[0], requests[0], requests[0]]);
});

test('garde les réponses en aperçu et respecte le mode public sans gestionnaire', async ({ page }) => {
  let posts = 0;
  await page.route('**/api/reponses', async route => {
    posts++;
    await route.fulfill({ status: 200 });
  });
  await page.goto('exemple-react/');
  await confirmImport(page, 'docs/exemples/formulaire-simple.json');
  const api = page.getByLabel('Envoyer les réponses à /api/reponses');
  await api.check();
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  for (const preview of [true, false]) {
    await page.locator('[data-name="nom"] input').fill('Amina');
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
    await expect(page.locator('[data-name="nom"] input')).toBeHidden();
    if (preview) {
      await page.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
      await api.uncheck();
      await page.getByRole('button', { name: 'Tester le stockage des pièces en mode public' }).click();
    }
  }
  expect(posts).toBe(0);
});

test('respecte la langue de soumission et le titre de la page hôte', async ({ page }, info) => {
  await page.route('**/api/reponses', route => route.fulfill({ status: 503 }));
  const path = info.outputPath('en.json');
  await writeFile(path, JSON.stringify({
    locale: 'en', elements: [{ type: 'text', name: 'name' }],
  }));
  await page.goto('exemple-react/');
  await confirmImport(page, path);
  await page.getByLabel('Envoyer les réponses à /api/reponses').check();
  await page.getByRole('button', { name: 'Tester la soumission API' }).click();
  await expect(page.locator('h1')).toHaveText(['Test de collecte']);
  await page.getByRole('button', { name: 'Complete', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Submission failed');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
});
