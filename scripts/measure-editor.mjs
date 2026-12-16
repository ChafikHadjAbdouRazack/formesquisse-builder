import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const key = 'formesquisse-builder.demo.coedition.v1';
const browser = await chromium.launch();
const server = await preview({ root: 'apps/demo', configFile: false, preview: { host: '127.0.0.1', port: 4187, strictPort: true } });
console.log(process.platform, process.arch, process.version, browser.version());

async function measure(size) {
  const elements = Array.from({ length: size }, (_, i) => ({ type: 'text', name: 'q' + i, title: 'Champ ' + i }));
  const document = { title: 'Devis', pages: [{ name: 'contact', elements }] };
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(15000);
  await page.addInitScript(({ key, document }) => localStorage.setItem(key, JSON.stringify(document)), { key, document });
  const now = () => page.evaluate(() => performance.now());
  const painted = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now())))));
  const button = name => page.getByRole('button', { name, exact: true });
  const properties = page.getByRole('complementary', { name: 'Propriétés' });
  const label = properties.getByLabel('Libellé', { exact: true });
  const filter = properties.getByRole('searchbox', { name: 'Rechercher une propriété' });
  const cards = page.locator('.fq-card-select:visible');
  await page.goto(server.resolvedUrls.local[0] + '?mode=coedition');
  await cards.nth(size - 1).waitFor();
  const open = await painted();
  const bytes = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => /\.(css|js)$/.test(entry.name)).reduce((total, entry) => total + entry.decodedBodySize, 0));
  await page.getByRole('button', { name: /^Benoît/ }).click();
  await button('Déconnecter Benoît').click();
  await page.getByRole('button', { name: /^Aïcha/ }).click();
  await cards.first().press('Enter');
  await label.selectText();
  let start = await now();
  const title = 'Devis 2026';
  await label.pressSequentially(title);
  const typing = await painted() - start;
  assert.equal(await label.inputValue(), title);
  await filter.focus();
  start = await now();
  await filter.fill('isRequired');
  await properties.getByRole('checkbox', { name: 'Réponse obligatoire', exact: true }).waitFor();
  const search = await painted() - start;
  await properties.getByRole('button', { name: 'Effacer', exact: true }).press('Enter');
  assert(await filter.evaluate(input => input === input.ownerDocument.activeElement));
  const down = properties.getByRole('button', { name: 'Descendre' });
  await down.focus();
  start = await now();
  await down.press('Enter');
  await cards.nth(1).getByText(title).waitFor();
  const move = await painted() - start;
  await page.getByRole('button', { name: /^Benoît/ }).click();
  const reconnect = button('Reconnecter Benoît');
  await reconnect.focus();
  start = await now();
  await reconnect.press('Enter');
  await cards.nth(1).getByText(title).waitFor();
  const remote = await painted() - start;
  await button('Enregistrer la révision partagée').click();
  elements[0].title = title;
  [elements[0], elements[1]] = [elements[1], elements[0]];
  assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key), document);
  await page.close();
  return { size, open, typing, search, move, remote, bytes };
}

try {
  for (const size of [10, 100, 500]) {
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push(await measure(size));
    console.log(Object.fromEntries(Object.keys(runs[0]).map(k =>
      [k, Math.round(runs.map(run => run[k]).sort((a, b) => a - b)[1])])));
  }
} finally {
  await browser.close();
  await server.close();
}
