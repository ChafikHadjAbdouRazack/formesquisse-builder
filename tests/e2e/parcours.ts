import { readFile } from 'node:fs/promises';
import type { Page, TestInfo } from '@playwright/test';

export async function addQuestion(page: Page, type: string, label: string) {
  await page.getByRole('complementary', { name: 'Types de questions' }).getByText(type, { exact: true }).click();
  await page.getByLabel('Libellé', { exact: true }).fill(label);
}

export async function exportForm(page: Page, testInfo: TestInfo, clickOptions?: { delay: number }) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le JSON' }).click(clickOptions);
  const download = await downloading;
  const path = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(path);
  return { path, definition: JSON.parse(await readFile(path, 'utf8')) };
}

export async function confirmImport(page: Page, path: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importer le JSON' }).click();
  await (await chooser).setFiles(path);
  const confirmation = page.getByRole('dialog', { name: 'Remplacer le brouillon par ce formulaire ?' });
  await confirmation.getByRole('button', { name: 'Remplacer le brouillon' }).click();
}
