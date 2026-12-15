import { expect, test } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { confirmImport, exportForm } from './parcours';

const demo = 'formesquisse-builder/';
const contact = 'docs/exemples/formulaire-simple.json';

test('conserve la destination, isole l’aperçu et route les envois et relances sans repli', async ({ page }, info) => {
  const posts: { path: string; key: string; body: string | null }[] = [];
  page.on('request', request => {
    if (request.method() === 'POST') posts.push({
      path: new URL(request.url()).pathname, key: request.headers()['idempotency-key'], body: request.postData(),
    });
  });
  const settings = page.getByRole('tab', { name: 'Réglages' });
  const select = page.getByRole('combobox', { name: 'Point de collecte' });
  const open = page.getByRole('link', { name: 'Tester le brouillon' });
  const disableB = page.getByLabel('Désactiver API B');
  async function submit() {
    await page.locator('[data-name="nom"] input').fill('Amina');
    await page.getByRole('button', { name: 'Terminer', exact: true }).click();
  }

  await page.goto(demo);
  await confirmImport(page, contact);
  await settings.click();
  await expect(select).toHaveValue('');
  await select.selectOption({ label: 'API A' });
  await page.reload();
  await settings.click();
  await expect(select).toHaveValue('api-a');
  const { definition, path } = await exportForm(page, info);
  expect(definition).toEqual({ ...JSON.parse(await readFile(contact, 'utf8')), formesquisseDestinationId: 'api-a' });
  await select.selectOption('api-b');
  await confirmImport(page, path);
  await settings.click();
  await expect(select).toHaveValue('api-a');
  await page.getByRole('button', { name: 'Aperçu', exact: true }).click();
  await submit();
  await page.getByRole('button', { name: 'Revenir à l’éditeur' }).click();
  expect(posts).toHaveLength(0);

  await open.click();
  await submit();
  await expect(page.getByText('Réponse de test reçue par API A.')).toBeVisible();
  expect(posts.map(post => post.path)).toEqual(['/api/collecte/a']);
  await page.goto(demo);
  await settings.click();
  await select.selectOption('api-b');
  await open.click();
  await page.getByLabel('Simuler une erreur HTTP 503').check();
  await submit();
  await expect(page.getByRole('alert')).toContainText('L’envoi a échoué');
  await page.getByLabel('Simuler une erreur HTTP 503').uncheck();
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(page.getByText('Réponse de test reçue par API B.')).toBeVisible();
  expect(posts.map(post => post.path)).toEqual(['/api/collecte/a', '/api/collecte/b', '/api/collecte/b']);
  expect(posts[1].key).toBeTruthy();
  expect(posts[2]).toEqual(posts[1]);
  expect(JSON.parse(posts[2].body!)).toEqual({ nom: 'Amina' });

  await page.goto(demo);
  await page.getByText('Options de la démo').click();
  await page.getByText('Collecte de test', { exact: true }).click();
  await disableB.check();
  await settings.click();
  await expect(page.getByRole('alert')).toContainText('Destination indisponible (api-b)');
  await open.click();
  await submit();
  await expect(page.getByRole('alert')).toContainText('Aucun envoi effectué');
  expect(posts).toHaveLength(3);

  await page.goto(demo);
  await settings.click();
  await select.selectOption({ label: 'Aucune destination sélectionnée' });
  await page.reload();
  await settings.click();
  await expect(select).toHaveValue('');
  expect((await exportForm(page, info)).definition).not.toHaveProperty('formesquisseDestinationId');
  await open.click();
  await submit();
  await expect(page.locator('[data-name="nom"] input')).toBeHidden();
  expect(posts).toHaveLength(3);
});

test('préserve une destination importée inconnue et autorise son remplacement', async ({ page }, info) => {
  const path = info.outputPath('inconnu.json');
  const original = { ...JSON.parse(await readFile(contact, 'utf8')), formesquisseDestinationId: 'ancienne-api' };
  await writeFile(path, JSON.stringify(original));
  await page.goto(demo);
  await confirmImport(page, path);
  await page.getByRole('tab', { name: 'Réglages' }).click();
  await expect(page.getByRole('alert')).toContainText('ancienne-api');
  expect((await exportForm(page, info)).definition).toEqual(original);
  await page.getByRole('combobox', { name: 'Point de collecte' }).selectOption('api-a');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await exportForm(page, info)).definition.formesquisseDestinationId).toBe('api-a');
});
